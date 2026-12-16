---
layout: single
title: "2. 인스타그램 팔로우·교류 분석 프로그램 — 내보내기 파일 살펴보기"
categories: [study]
permalink: /study/instagram-analyzer-02-export-files/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** 내보내기 파일 살펴보기
- **사용 기술** Python(zipfile, json, dataclasses), pytest, Claude Code

이 프로그램의 팔로워·팔로잉 목록은 인스타그램 공식 기능인 **내 정보 다운로드**로 받은 파일에서 가져온다. 파일을 읽는 코드를 짜기 전에, 받은 파일이 실제로 어떻게 생겼는지부터 확인했다. 인터넷에 정리된 예전 형식을 믿고 코드를 짰다가 틀리면, 나중에 맞팔 계산까지 전부 틀어지기 때문이다.

## 내보내기 요청

인스타그램 앱의 계정 센터에서 **내 정보 다운로드**를 열고, 다음처럼 요청했다.

- 항목: 팔로워 및 팔로잉, 좋아요, 댓글
- 기간: 전체 기간
- 형식: **JSON** (기본값은 HTML이라 바꿔야 한다)

좋아요와 댓글 항목은 "내가 다른 사람에게 한 교류"를 보기 위해 넣었다. 그런데 지금까지 남긴 좋아요나 댓글이 없어서, 파일 형식을 확인할 수 있도록 요청하기 전에 좋아요와 댓글을 하나씩 남겼다.

준비가 끝난 뒤 ZIP 파일 하나를 받았다. 이 파일은 프로그램 폴더의 `data/raw/<요청 날짜>/`에 압축을 풀지 않은 채 넣었다. `data/`는 [지난 글]({{ '/study/instagram-analyzer-01-setup/' | relative_url }})에서 커밋 대상에서 빼 두었기 때문에 공개 저장소에 올라가지 않는다.

## ZIP 안에 들어 있던 것

```text
connections/followers_and_following/
├─ followers_1.json                  팔로워
├─ following.json                    팔로잉
├─ recently_unfollowed_profiles.json 최근 내가 언팔로우한 계정
├─ pending_follow_requests.json      대기 중인 팔로우 요청
├─ recent_follow_requests.json       최근 팔로우 요청
├─ removed_suggestions.json          추천에서 지운 계정
└─ blocked_profiles.json             차단한 계정
your_instagram_activity/
├─ likes/liked_posts.json            내가 좋아요를 누른 게시물
├─ likes/liked_comments.json         내가 좋아요를 누른 댓글
└─ comments/post_comments_1.json     내가 쓴 댓글
```

팔로워·팔로잉만 생각했는데, 최근에 내가 언팔로우한 계정이나 보낸 팔로우 요청 같은 파일도 함께 들어 있었다. "내가 언팔로우한 계정" 기능에 바로 쓸 수 있는 파일이다.

파일 안에는 다른 사람의 아이디가 잔뜩 들어 있다. 그래서 구조를 볼 때는 실제 값이 화면에 나오지 않게, 값은 가리고 키 이름과 형태만 출력해서 확인했다. 아래 예시의 아이디와 이름도 모두 가짜다.

## 살펴보며 발견한 것

### 1. 팔로워와 팔로잉의 형식이 다르다

같은 폴더에 있는 두 파일인데 아이디가 들어 있는 위치가 달랐다.

팔로워(`followers_1.json`)는 파일 전체가 목록이고, 아이디는 `value`에 있다.

```json
[
  {
    "title": "",
    "string_list_data": [
      {"href": "https://www.instagram.com/example_user01", "value": "example_user01", "timestamp": 1765000000}
    ]
  }
]
```

팔로잉(`following.json`)은 `relationships_following`이라는 키 안에 목록이 있고, 아이디는 `title`에 있다. `value`는 아예 없고, 주소에는 `/_u/`가 끼어 있다.

```json
{
  "relationships_following": [
    {
      "title": "example_user02",
      "string_list_data": [
        {"href": "https://www.instagram.com/_u/example_user02", "timestamp": 1765000000}
      ]
    }
  ]
}
```

팔로워 파일만 보고 "아이디는 `value`에 있다"고 코드를 짰다면 팔로잉 목록의 아이디가 전부 비었을 것이다. 그러면 맞팔이 0명으로 나왔을 것이다.

### 2. 한글과 이모지가 깨져 있다

최근 언팔로우 같은 파일은 `label_values` 안에 "라벨"과 "값"이 짝으로 들어 있다. 그런데 라벨 이름부터 이상했다.

```text
"label": "ì\u009d´ë¦\u0084"
```

이건 "이름"이라는 글자다. UTF-8로 저장해야 할 한글을 바이트 단위로 쪼개 latin-1 글자처럼 적어 둔 상태다. 거꾸로 latin-1 바이트로 되돌린 뒤 UTF-8로 읽으면 원래 글자가 나온다. 라벨뿐 아니라 사람들의 표시 이름, 내가 쓴 댓글의 이모지도 같은 방식으로 깨져 있었다.

### 3. 계정의 고유 번호는 어디에도 없다

어느 파일에도 계정의 숫자 고유 ID가 없고 아이디만 있다. 기획 글에서 예상했던 대로, 아이디를 바꾼 사람은 "언팔로우 1명 + 새 팔로워 1명"으로 보이게 된다. 이 문제는 5번 글에서 다룬다.

### 4. 항목이 하나뿐이면 목록이 아니다

좋아요와 댓글을 하나씩만 남겼더니, 두 파일은 목록(`[...]`)이 아니라 객체 하나(`{...}`)로 들어 있었다. 항목이 여러 개면 목록이 될 가능성이 높다. 그래서 읽는 쪽에서는 둘 다 받아들이도록 해야 한다.

### 5. 의미를 모르는 값은 해석하지 않는다

좋아요를 누른 게시물 파일에는 `title`이 붙은 값이 몇 개 더 있었다. 무엇을 뜻하는지 확인할 방법이 없어서 지금은 저장만 하고 해석하지 않기로 했다. 확인되지 않은 의미를 짐작해서 쓰면 나중에 분석 결과도 믿을 수 없게 되기 때문이다.

## 형식 문서를 먼저 쓰고 코드는 Claude Code에게

확인한 내용을 저장소에 [`docs/export-format.md`](https://github.com/woohyeokk/instagram-analyzer/blob/main/docs/export-format.md)로 정리했다. 파일별 구조와 처리 규칙을 가짜 예시와 함께 적은 문서다. 그다음 Claude Code에게 이 문서를 기준으로 ZIP 읽기 모듈을 만들어 달라고 했다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/export-claude-task.webp" alt="Claude Code에 내보내기 ZIP 읽기 작업을 지시하자 형식 문서와 폴더 구조부터 확인하는 화면" caption="작업 지시. Claude Code는 형식 문서를 먼저 읽고, 실제 ZIP도 값을 빼고 구조만 다시 확인했다." %}

지시에서 특히 신경 쓴 조건은 두 가지였다.

- 확인용 명령은 **개수만** 출력하고 아이디는 출력하지 않는다.
- `data/`의 실제 파일은 읽기만 하고 복사하거나 커밋하지 않는다.

## 만들어진 코드

결과는 `src/instagram_analyzer/export_reader.py` 하나에 들어 있다. 핵심은 위에서 발견한 문제들을 각각 처리하는 작은 함수들이다.

깨진 글자는 이렇게 되돌린다. 원래 정상인 글자에 적용하면 오류가 나므로, 그때는 그대로 둔다.

```python
def restore_text(text: str) -> str:
    """latin-1로 잘못 저장된 UTF-8 문자열을 복원한다. 실패하면 그대로 돌려준다."""
    try:
        return text.encode("latin-1").decode("utf-8")
    except UnicodeError:
        return text
```

목록과 객체 하나를 같이 받아들이는 부분이다.

```python
def _as_list(value: Any) -> list[dict[str, Any]]:
    """목록은 그대로, 객체 하나는 한 개짜리 목록으로 바꾼다."""
    if isinstance(value, dict):
        value = [value] if value else []
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, dict)]
```

팔로워와 팔로잉은 같은 함수로 읽는다. 아이디를 `value` → `title` → 주소 끝부분 순서로 찾기 때문에, 두 파일의 형식이 달라도 한 함수로 처리된다.

```python
def _parse_relationship(item: dict[str, Any]) -> Iterator[ExportItem]:
    """팔로워·팔로잉. 아이디는 value → title → href 끝부분 순서로 찾는다."""
    for entry in _as_list(item.get("string_list_data")) or [{}]:
        url = _text(entry.get("href"))
        username = (
            _text(entry.get("value"))
            or _text(item.get("title"))
            or _username_from_url(url)
        )
        yield ExportItem(username, _time(entry.get("timestamp")), url, raw=item)
```

각 항목은 아이디, 시각, 원본 주소를 가진 `ExportItem`으로 만들어진다. 의미를 모르는 값까지 담긴 원본 항목은 `raw`에 그대로 남긴다.

### 요청하지 않았는데 들어간 것: "파일 없음"과 "0개"의 구분

Claude Code는 ZIP에 **파일이 없었던 것**과 **파일은 있는데 항목이 0개인 것**을 구분해서 기록하게 만들었다. 정리 내용에 적힌 이유가 설득력이 있었다. 다음에 받은 ZIP에 실수로 팔로워 파일이 빠져 있으면, 이걸 구분하지 않을 경우 "팔로워 0명"으로 읽힌다. 그러면 이전 목록과 비교할 때 **모든 팔로워가 언팔로우한 것**으로 계산된다. 다음 단계에서 날짜별로 저장하고 비교할 때도 이 구분을 그대로 쓸 생각이다.

아는 파일이 하나도 없는 ZIP(예를 들어 HTML 형식으로 받은 경우)이나 깨진 JSON은 조용히 0개로 넘기지 않고 오류를 내도록 했다.

## 확인한 방법

- **가짜 데이터 테스트**: 형식 문서와 똑같은 구조로 가짜 ZIP을 만드는 테스트 도우미를 두고, 깨진 글자 복원, 목록·객체 처리, 없는 파일 건너뛰기 등을 검사하는 테스트 20개를 만들었다. 모두 통과했다.
- **실제 파일 확인**: `check_export.py`에 실제 ZIP 경로를 주면 항목별 개수와 맞팔 수만 출력된다. 팔로워·팔로잉 수가 그동안 쓰던 앱에서 보던 숫자와 같았고, 남겨 둔 좋아요·댓글도 각각 1개씩 읽혔다.

```powershell
.\.venv\Scripts\python.exe check_export.py "ZIP 경로"
```

## 다음 글

이제 ZIP을 읽을 수 있다. 다음 글에서는 읽은 내용을 날짜별로 쌓아 둘 SQLite 데이터베이스를 설계한다. 이번에 나온 "파일 없음"과 "0개"의 구분, 원본을 그대로 보관한다는 원칙을 테이블 구조에 어떻게 담을지가 핵심이다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
