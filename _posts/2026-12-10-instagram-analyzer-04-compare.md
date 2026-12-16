---
layout: single
title: "4. 인스타그램 팔로우·교류 분석 프로그램 — 맞팔과 팔로우 변화 비교"
categories: [study]
permalink: /study/instagram-analyzer-04-compare/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** 맞팔과 팔로우 변화 비교
- **사용 기술** Python(sqlite3, 집합 연산), pytest, Claude Code

[지난 글]({{ '/study/instagram-analyzer-03-sqlite/' | relative_url }})에서 내보내기 ZIP을 받을 때마다 그 시점의 목록을 데이터베이스에 쌓아 두게 만들었다. 이번에는 쌓인 목록으로 이 프로그램을 만들게 된 원래 질문에 답한다. **누가 나를 맞팔하지 않는지, 지난번과 비교해 누가 새로 들어오고 누가 사라졌는지**다.

## 계산할 것

스냅샷 하나만 있어도 알 수 있는 것과, 두 개가 있어야 알 수 있는 것으로 나눴다.

| 필요한 스냅샷 | 항목 | 계산 |
|---|---|---|
| 하나 | 내가 팔로우하지만 나를 팔로우하지 않는 계정 | 팔로잉 − 팔로워 |
| 하나 | 나를 팔로우하지만 내가 팔로우하지 않는 계정 | 팔로워 − 팔로잉 |
| 하나 | 맞팔 | 팔로워 ∩ 팔로잉 |
| 둘 | 새 팔로워 | 이후 팔로워 − 이전 팔로워 |
| 둘 | 새 팔로잉 | 이후 팔로잉 − 이전 팔로잉 |
| 둘 | 사라진 팔로워 | 이전 팔로워 − 이후 팔로워 |
| 둘 | 내가 언팔로우한 계정 | 이전 팔로잉 − 이후 팔로잉 |

모두 아이디 **집합의 차집합과 교집합**이라 계산 자체는 간단하다. 이번 단계에서 신경 쓴 것은 계산식보다 **결과를 어떻게 부르고, 언제 계산하지 않을지**였다.

### "언팔로우" 대신 "사라진 팔로워"

이전에 팔로워 목록에 있다가 이번에 없는 사람이 꼭 나를 언팔로우한 것은 아니다. 계정을 지웠거나, 잠시 비활성화했거나, 아이디를 바꿨을 수도 있다. 내보내기 파일만으로는 이 넷을 구분할 수 없다. 그래서 이름을 **"사라진 팔로워"**로 정하고, 원인은 단정하지 않기로 했다.

### 계산할 수 없을 때는 0명이 아니라 "비교 불가"

2번 글에서부터 이어 온 "파일 없음"과 "0개"의 구분이 여기서 쓰인다. 한쪽 스냅샷에 팔로워 파일이 없었다면, 팔로워 관련 결과는 **0명이 아니라 "비교 불가"**로 돌려준다. 이 구분이 없으면 파일 하나가 빠진 날 "팔로워 전원이 사라졌다"는 결과가 나온다.

### 최근 언팔로우 목록으로 한 번 더 확인

내보내기 파일에는 "최근 내가 언팔로우한 계정" 목록이 따로 들어 있다. 기준은 팔로잉 목록 비교로 두고, 그 계정이 이후 스냅샷의 최근 언팔로우 목록에도 있으면 **표시만** 해 두기로 했다. 두 자료가 일치하는지 볼 수 있지만, 이 목록이 얼마나 오래된 것까지 담는지는 확인하지 못해서 기준으로 쓰지는 않았다.

## 만들어진 코드

이번에도 위 규칙을 지시문으로 정리해 Claude Code에게 맡겼다. 결과는 `src/instagram_analyzer/compare.py`에 있다.

핵심은 섹션의 아이디 집합을 꺼내는 함수다. 스냅샷에 그 섹션이 없으면 빈 집합이 아니라 `None`을 돌려준다.

```python
def _usernames(conn, import_id, section):
    """섹션의 아이디 집합. 스냅샷에 섹션이 없으면 None."""
    key = (import_id, section)
    if not conn.execute(
        "SELECT 1 FROM sections WHERE import_id = ? AND section = ?", key
    ).fetchone():
        return None
    rows = conn.execute(
        """
        SELECT username FROM relation_items
        JOIN accounts ON accounts.id = account_id
        WHERE import_id = ? AND section = ?
        """,
        key,
    )
    return frozenset(username for (username,) in rows)
```

그리고 집합 연산을 감싸서, 어느 한쪽이라도 `None`이면 결과도 `None`이 되게 했다. "비교 불가"가 계산을 거치면서 0명으로 바뀌지 않도록 하는 장치다.

```python
def _minus(left, right):
    return None if left is None or right is None else left - right

def _both(left, right):
    return None if left is None or right is None else left & right
```

두 스냅샷의 변화는 이 두 함수를 조합해 계산한다.

```python
def get_changes(conn, before_id, after_id):
    old_followers = _usernames(conn, before_id, "followers")
    new_followers = _usernames(conn, after_id, "followers")
    old_following = _usernames(conn, before_id, "following")
    new_following = _usernames(conn, after_id, "following")
    unfollowed = _minus(old_following, new_following)
    return Changes(
        new_followers=_minus(new_followers, old_followers),
        new_following=_minus(new_following, old_following),
        lost_followers=_minus(old_followers, new_followers),
        unfollowed=unfollowed,
        unfollowed_in_recent=_both(
            unfollowed, _usernames(conn, after_id, "recently_unfollowed")
        ),
    )
```

## 가짜 데이터로 따라가 보기

결과를 확인하기 쉽게 가짜 계정으로 두 스냅샷을 만들어 봤다.

| | 12월 1일 | 12월 8일 |
|---|---|---|
| 팔로워 | user_a, user_b, user_c | user_b, user_c, user_f |
| 팔로잉 | user_b, user_c, user_d, user_e | user_c, user_d, user_f |
| 최근 언팔로우 | — | user_b |

손으로 계산하면 새 팔로워는 user_f, 사라진 팔로워는 user_a, 새 팔로잉은 user_f, 내가 언팔로우한 계정은 user_b와 user_e다. 그중 user_b는 최근 언팔로우 목록에도 있다. 비교 명령(`compare_snapshots.py`)을 실행하면 같은 결과가 인원수로 나온다. 실제 데이터를 쓸 때 아이디가 화면에 찍히지 않도록, 명령은 인원수만 출력한다.

```text
$ python compare_snapshots.py
[스냅샷 2026-12-08]
내가 팔로우하지만 나를 팔로우하지 않는 계정: 1명
나를 팔로우하지만 내가 팔로우하지 않는 계정: 1명
맞팔: 2명

[변화 2026-12-01 → 2026-12-08]
새 팔로워: 1명
새 팔로잉: 1명
사라진 팔로워: 1명
내가 언팔로우한 계정: 2명 (최근 언팔로우 목록에도 있음: 1명)
```

### 두 시점 사이의 일은 보이지 않는다

스냅샷 비교에는 분명한 한계가 있다. 12월 1일과 8일 사이에 누군가 나를 팔로우했다가 다시 끊었다면, 두 목록 어디에도 나오지 않아 결과에 잡히지 않는다. 반대로 세 번째 스냅샷이 생기면 "나갔다가 다시 들어온 사람"은 1→2 비교에서 사라진 팔로워로, 2→3 비교에서 새 팔로워로 각각 잡힌다. Claude Code는 이 경우를 테스트로 만들어 확인했고, 한계는 코드 주석에 적어 두었다. 내보내기를 자주 받을수록 빠지는 일이 줄어든다.

## 이번부터 바뀐 것: 커밋과 푸시도 Claude Code가

지금까지는 Claude Code가 코드를 만들면 내가 GitHub Desktop으로 커밋했다. 이번부터는 테스트가 통과하면 Claude Code가 직접 커밋하고 푸시하도록 `CLAUDE.md`의 작업 규칙을 바꿨다. 공개 저장소라서 안전장치를 함께 넣었다.

- `git add .`처럼 폴더 전체를 올리지 않고, 이번에 만든 파일을 하나씩 지정한다.
- 커밋 직전에 `data/`, `*.db`, `*.zip`, 토큰 파일이 섞여 있지 않은지 확인하고, 하나라도 있으면 멈춘다.
- 강제 푸시나 기록을 고쳐 쓰는 명령은 쓰지 않는다.

처음 푸시할 때는 Git이 GitHub 로그인 창을 띄웠다. GitHub Desktop에 로그인돼 있어도 명령줄 Git은 로그인 정보를 따로 관리할 수 있기 때문이다. **Sign in with your browser**로 한 번 승인하자 푸시가 이어서 진행됐다.

## 확인한 방법

- **테스트**: 비교 테스트를 추가해 전체 48개가 통과했다. 빈 섹션은 0명, 빠진 섹션은 비교 불가로 나오는지, 나갔다 다시 들어온 계정, 없는 스냅샷 번호를 넣었을 때 오류가 나는지 등을 검사한다. 여러 테스트가 같이 쓰는 임시 DB와 가짜 ZIP 준비 코드는 Claude Code가 `tests/conftest.py`로 따로 모았다.
- **실제 데이터**: 지금은 내 스냅샷이 하나뿐이라 맞팔과 한쪽만 팔로우하는 계정까지만 계산할 수 있다. 변화 비교는 두 번째 내보내기 파일이 도착하면 확인할 예정이다.

## 다음 글

비교 결과의 "사라진 팔로워"와 "새 팔로워" 중에는 아이디만 바꾼 같은 사람이 섞여 있을 수 있다. 다음 글에서는 고유 번호가 없는 내보내기 파일에서 아이디 변경 후보를 어떻게 찾을지 다룬다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
