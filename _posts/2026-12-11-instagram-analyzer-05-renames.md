---
layout: single
title: "5. 인스타그램 팔로우·교류 분석 프로그램 — 아이디 변경 후보 찾기"
categories: [study]
permalink: /study/instagram-analyzer-05-renames/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** 아이디 변경 후보 찾기
- **사용 기술** Python(sqlite3, collections), SQLite 스키마 업그레이드, pytest, Claude Code

[지난 글]({{ '/study/instagram-analyzer-04-compare/' | relative_url }})에서 두 스냅샷을 비교해 새 팔로워와 사라진 팔로워를 찾았다. 그런데 이 결과에는 함정이 하나 있다. 내보내기 파일에는 계정의 고유 번호가 없고 아이디만 있어서, 누군가 **아이디만 바꿔도 "사라진 팔로워 1명 + 새 팔로워 1명"**으로 나온다. 이번에는 이런 경우를 골라내는 방법을 만들었다.

## 단서: 팔로우한 시각

고유 번호가 없으니 다른 단서가 필요했다. 내보내기 파일의 팔로워·팔로잉 항목에는 아이디와 함께 **팔로우한 시각**이 들어 있다. 아이디만 바꿨다면 팔로우 관계는 그대로이므로, 팔로우한 시각도 그대로일 것이라고 봤다.

그래서 두 스냅샷 사이에서 **사라진 계정과 새로 생긴 계정의 팔로우 시각이 정확히 같으면** 같은 사람일 수 있다고 보고 묶기로 했다.

다만 이건 **아직 실제 사례로 확인하지 않은 가정**이다. 인스타그램이 아이디 변경 뒤에도 팔로우 시각을 그대로 유지하는지는 실제로 누군가 아이디를 바꾼 데이터를 받아 봐야 알 수 있다. 그래서 이 프로그램은 이렇게 찾은 쌍을 **"후보"**라고만 부르고, 같은 사람이라고 단정하지 않는다.

## 규칙

설계 문서([`docs/rename-design.md`](https://github.com/woohyeokk/instagram-analyzer/blob/main/docs/rename-design.md))에 정한 규칙은 이렇다.

1. 팔로워와 팔로잉 각각에서, 사라진 계정과 새 계정을 팔로우 시각별로 모은다.
2. 같은 시각에 사라진 계정이 하나, 새 계정이 하나면 **후보 쌍**으로 묶는다.
3. 같은 시각에 여러 명이 있으면(예를 들어 같은 초에 여러 명을 팔로우한 경우) 누구와 누가 짝인지 알 수 없다. 이때는 쌍을 만들지 않고 **"모호함"**으로 개수만 센다.
4. 팔로우 시각이 없는 항목은 후보를 만들지 않는다.
5. 후보는 사용자가 두 프로필을 직접 보고 **확정**하거나 **거절**한다. 확정한 쌍만 같은 사람으로 다룬다.

2번과 3번이 핵심이다. 틀린 짝을 하나 만드는 것보다 짝을 만들지 않는 편이 낫다고 판단했다.

## 저장 구조: 계정을 합치지 않는다

후보와 결정은 새 테이블 두 개에 저장한다.

```text
username_links           이전 아이디 → 이후 아이디, 상태(후보·확정·거절), 찾은 시각, 결정한 시각
username_link_evidence   후보가 된 근거 (어느 섹션, 어느 두 스냅샷, 팔로우 시각)
```

확정하더라도 계정 기록(`accounts`)을 하나로 합치지는 않는다. 두 아이디를 잇는 연결만 남긴다. 나중에 Instagram Graph API로 댓글 작성자의 고유 ID를 받게 되면, 그걸로 후보를 확정하는 방법을 더할 수 있게 하려는 것이다.

테이블이 늘어서 데이터베이스 스키마 버전을 1에서 2로 올렸다. 이미 만들어 둔 버전 1 데이터베이스는 열 때 자동으로 새 테이블만 추가되고, 기존 데이터는 그대로 남는다.

## 만들어진 코드

이번에도 설계 문서를 주고 Claude Code에게 구현을 맡겼다. 후보를 찾는 핵심은 `renames.py`의 함수 하나다. 사라진 계정과 새 계정을 팔로우 시각별로 묶은 뒤, 양쪽에 딱 한 명씩 있는 시각만 쌍으로 만든다.

```python
def _scan_section(before, after):
    gone = defaultdict(list)
    for name in before.keys() - after.keys():
        if before[name] is not None:  # 시각이 없으면 후보를 만들지 않는다
            gone[before[name]].append(name)
    came = defaultdict(list)
    for name in after.keys() - before.keys():
        if after[name] is not None:
            came[after[name]].append(name)

    pairs = {}
    ambiguous = 0
    for time in gone.keys() & came.keys():
        if len(gone[time]) == 1 and len(came[time]) == 1:
            pairs[(gone[time][0], came[time][0])] = time
        else:
            ambiguous += 1
    return SectionScan(pairs, ambiguous)
```

비교 결과에 반영하는 부분은 지난 글의 `get_changes`에 더해졌다. **확정된 쌍만** 새 팔로워와 사라진 팔로워에서 함께 빼고, "아이디 변경"으로 따로 보여준다. 아직 결정하지 않은 후보나 거절한 쌍은 원래 결과를 그대로 둔다.

```python
def _without_renamed(gained, lost, confirmed, renamed):
    """확정된 쌍 중 이전 아이디가 lost에, 이후 아이디가 gained에 있는 것을 뺀다."""
    if gained is None or lost is None:
        return gained, lost
    remaining_gained, remaining_lost = set(gained), set(lost)
    for old, new in confirmed:
        if old in remaining_lost and new in remaining_gained:
            remaining_lost.remove(old)
            remaining_gained.remove(new)
            renamed.add((old, new))
    return frozenset(remaining_gained), frozenset(remaining_lost)
```

## 가짜 데이터로 따라가 보기

12월 1일에는 팔로워가 user_a, user_b, user_c였다. 12월 8일에는 user_b가 user_b_new로 아이디를 바꿨고, user_a는 떠났고, user_f가 새로 팔로우했다고 가정했다. user_b와 user_b_new의 팔로우 시각은 같게 두었다.

먼저 비교 결과를 보면, 아이디를 바꾼 user_b가 사라진 팔로워와 새 팔로워에 하나씩 섞여 있다. 마지막 줄에 후보가 1쌍 있다고 나온다.

```text
$ python compare_snapshots.py
[변화 2026-12-01 → 2026-12-08]
새 팔로워: 2명
새 팔로잉: 1명
사라진 팔로워: 2명
내가 언팔로우한 계정: 1명 ...
아이디 변경 확정 0쌍, 후보 1쌍(모호함 0)
```

후보 목록에서는 두 아이디와 근거, 직접 확인해 볼 수 있는 두 프로필 주소가 나온다. user_b는 나를 팔로우하고 나도 팔로우하던 사이라, 팔로워와 팔로잉 양쪽이 근거로 잡혔다.

```text
$ python rename_candidates.py
#1 user_b → user_b_new (근거: 팔로워, 팔로잉)
    이전: https://www.instagram.com/user_b/
    이후: https://www.instagram.com/user_b_new/

팔로우 시각이 같다는 것만으로 찾은 후보입니다. 프로필을 확인한 뒤
같은 사람이면 confirm <번호>, 아니면 reject <번호>로 정하세요.
```

확정하고 다시 비교하면, user_b는 사라진 팔로워와 새 팔로워에서 빠지고 아이디 변경으로 옮겨 간다. 남은 결과는 실제로 떠난 user_a와 새로 온 user_f뿐이다.

```text
$ python rename_candidates.py confirm 1
#1 user_b → user_b_new: 확정함

$ python compare_snapshots.py
[변화 2026-12-01 → 2026-12-08]
새 팔로워: 1명
새 팔로잉: 0명
사라진 팔로워: 1명
내가 언팔로우한 계정: 0명 ...
아이디 변경 확정 1쌍, 후보 0쌍(모호함 0)
```

이 명령은 내 PC에서 내 데이터를 확인하는 도구라 아이디를 그대로 보여준다. 그래서 개발 중에 실제 데이터로 실행할 때는 개수만 보는 `--count` 옵션만 쓰도록 했다.

## 확인한 방법

- **테스트**: 아이디 변경 테스트를 추가해 전체 66개가 통과했다. 팔로우 시각이 같은 한 쌍, 같은 시각이 여럿인 모호한 경우, 팔로워·팔로잉 양쪽에서 같은 쌍이 나오는 경우, 다시 실행해도 중복 저장되지 않고 확정·거절이 유지되는지, 확정한 쌍만 비교 결과에서 빠지는지, 버전 1 데이터베이스가 자동으로 올라가는지를 검사한다.
- **실제 데이터**: 아직 스냅샷이 하나뿐이라 후보를 찾을 수 없다. 두 번째 내보내기 파일을 받으면 다시 확인하고, 그 사이 실제로 아이디를 바꾼 사람이 있다면 팔로우 시각이 정말 유지되는지도 그때 확인할 수 있다.

## 남겨 둔 것

- **내가 남긴 좋아요·댓글의 중복**: 3번 글에서 짚은 문제로, 상대가 아이디를 바꾸면 같은 기록이 두 번 저장될 수 있다. 확정된 쌍을 이용해 랭킹 단계에서 합칠 예정이다.
- **화면에서 확정하기**: 지금은 명령으로 확정하고 거절한다. 다음 단계인 관계 화면에서 버튼으로 할 수 있게 만든다.

## 다음 글

지금까지 만든 기능은 모두 명령줄에서 숫자로만 확인할 수 있었다. 다음 글에서는 Streamlit으로 맞팔, 팔로우 변화, 아이디 변경 후보를 한 화면에서 보고 확정할 수 있는 관계 화면을 만든다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
