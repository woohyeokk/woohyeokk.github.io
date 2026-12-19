---
layout: single
title: "9. 인스타그램 팔로우·교류 분석 프로그램 — 좋아요 붙여넣기 처리"
categories: [study]
permalink: /study/instagram-analyzer-09-likes-paste/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** 브라우저에서 복사한 좋아요 목록을 붙여넣어 아이디를 뽑고, 확인한 뒤 게시물별로 저장하기
- **사용 기술** Streamlit(`st.components.v2`), Python `html.parser`, SQLite, pytest, Playwright, Claude Code

[지난 글]({{ '/study/instagram-analyzer-08-comments-tags/' | relative_url }})까지 Graph API로 댓글과 태그를 받았다. 하지만 **누가 좋아요를 눌렀는지**는 Graph API로 받을 수 없다. 게시물마다 좋아요 수만 온다.

기획 단계에서 이 부분은 화면 캡처와 OCR로 읽는 방법도 생각했지만, PC 웹에서 좋아요 목록을 드래그해 복사하는 방법을 쓰기로 했다. 미리 붙여넣어 봤을 때 사람마다 `instagram.com/<아이디>/` 링크가 함께 따라왔기 때문이다. 링크 주소에서 아이디를 꺼내면 글자를 잘못 읽을 걱정이 없다.

프로그램은 인스타그램에 접속하지 않는다. 목록을 펼치고 복사하는 것은 내가 직접 하고, 프로그램은 붙여넣은 내용만 읽는다.

## 붙여넣기 칸: 링크까지 받기

처음 부딪힌 문제는 Streamlit의 기본 입력 칸이었다. `st.text_area`에 붙여넣으면 **글자만** 들어가고 링크는 사라진다. 브라우저가 복사할 때 클립보드에는 서식이 있는 HTML(`text/html`)과 글자만 있는 내용(`text/plain`)이 함께 담기는데, 글자 칸은 뒤쪽만 받기 때문이다.

그래서 붙여넣기만 받는 작은 칸을 직접 만들었다. 설치된 Streamlit 1.68에 HTML·CSS·자바스크립트를 바로 넣어 쓰는 `st.components.v2`가 있어서, 별도 빌드 과정 없이 파일 하나로 끝났다.

```javascript
export default function(component) {
    const { data, parentElement, setTriggerValue } = component;
    const box = parentElement.querySelector("#box");
    box.onpaste = (event) => {
        event.preventDefault();
        event.stopPropagation();
        const html = event.clipboardData.getData("text/html");
        const text = event.clipboardData.getData("text/plain");
        const tooLarge = Math.max(html.length, text.length) > data.limit;
        setTriggerValue("pasted", tooLarge ? { too_large: true } : { html, text });
    };
    // 붙여넣기 전용이라 글자 입력과 끌어다 놓기는 막는다.
    box.onbeforeinput = (event) => event.preventDefault();
    box.ondrop = (event) => event.preventDefault();
}
```

칸을 누르고 Ctrl+V를 눌렀을 때 생기는 `paste` 이벤트에서만 두 내용을 읽어 Python으로 넘긴다. 프로그램이 스스로 클립보드를 읽는 기능(`navigator.clipboard`)은 쓰지 않았다. 받은 HTML은 화면에 그리지 않고 글자 그대로 넘기므로, 안에 든 그림을 불러오거나 코드를 실행하지도 않는다.

이 칸이 안 될 때를 대비해 아래에 "글자로 붙여넣기" 칸도 하나 두었다.

## 아이디 뽑기

해석은 표준 라이브러리 `html.parser`로 했다. 순서는 이렇다.

1. HTML의 `<a href>`에서 `https://www.instagram.com/<아이디>/`와 `/<아이디>/`를 찾는다. 아이디는 영문 소문자, 숫자, 점, 밑줄로 된 1~30자다.
2. 게시물(`/p/`), 릴스, 탐색, 스토리처럼 프로필이 아닌 주소는 뺀다.
3. 한 사람에게 링크가 여러 개 있어도 처음 나온 순서대로 한 번만 넣는다.
4. 그 사람의 링크 뒤에 나오는 글자 줄 가운데 아이디와 다르고 버튼 글자가 아닌 첫 줄을 **표시 이름**으로 저장한다. 표시 이름은 참고용이다.

주소 하나를 판단하는 함수는 아래와 같다. 뺀 주소는 종류만 세고, 주소 값 자체는 결과에 넣지 않는다. 뒤에 나오는 확인 도구가 이 종류를 출력하기 때문이다.

```python
def classify_link(href: str | None) -> tuple[str, str]:
    """(absolute 또는 relative, 아이디) 또는 (excluded, 제외한 종류)."""
    if not href or not href.strip():
        return "excluded", "주소 없음"
    try:
        parts = urlsplit(href.strip())
        host = parts.hostname
    except ValueError:
        return "excluded", "잘못된 주소"
    if host:
        if parts.scheme not in ("http", "https", "") or host not in INSTAGRAM_HOSTS:
            return "excluded", "다른 사이트"
    elif parts.scheme or not parts.path.startswith("/"):
        return "excluded", "그 밖의 주소"
    segments = [segment for segment in parts.path.split("/") if segment]
    if not segments:
        return "excluded", "홈"
    if segments[0] in NON_PROFILE_PATHS:
        return "excluded", segments[0]
    if len(segments) > 1:
        return "excluded", "아이디 아래 주소"
    if not is_username(segments[0]):
        return "excluded", "아이디 규칙에 맞지 않음"
    return "absolute" if host else "relative", segments[0]
```

HTML에 프로필 링크가 하나도 없으면 글자만 보고 해석한다. 빈 줄과 "팔로우", "팔로잉" 같은 버튼 글자를 뺀 뒤, 아이디 규칙에 맞는 줄은 아이디로, 그 바로 다음 줄은 표시 이름으로 본다.

이 방법에는 약점이 있다. 표시 이름이 영문 소문자로만 되어 있으면 아이디와 구별할 수 없다. 그래서 아이디처럼 보이는 줄이 연달아 나오면, 둘째 줄부터 **확인 필요**로 표시해 사용자가 직접 보고 빼게 했다.

## 확인하고 저장하기

화면은 세 부분이다. 게시물을 고르고, 붙여넣고, 결과를 확인한 뒤 저장한다.

게시물은 7단계에서 받아 둔 게시물 목록에서 고른다. 다른 게시물에 저장하는 실수를 막으려고 처음에는 아무것도 골라 두지 않았다. 브라우저 주소창의 게시물 주소를 붙여넣으면 그 게시물이 자동으로 골라진다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/likes-paste-preview.webp" alt="좋아요 붙여넣기 화면. 게시물 주소로 가짜 게시물 2를 고르고 붙여넣은 뒤, 붙여넣은 18명 / API 좋아요 수 20 → 수집 완료율 90.0% 문장과 포함·순서·아이디·표시 이름·추출 방법·확인 필요·내 계정 열이 있는 표가 보인다" caption="붙여넣은 뒤의 확인 화면(가짜 데이터). 체크를 풀면 그 사람은 저장되지 않는다." %}

표 위에는 **수집 완료율**을 보여 준다. 붙여넣은 인원을 API가 알려 준 좋아요 수와 비교한 값이다. 목록이 길어서 일부가 복사되지 않았다면 이 숫자가 100%보다 낮게 나온다. 체크를 풀면 바로 다시 계산된다.

표에서 확인할 것은 아이디, 표시 이름, 추출 방법(링크/글자 규칙)이다. 내 계정이 목록에 있으면 빼지 않고 "내 계정"으로만 표시한다. 랭킹에서 나를 빼는 일은 다음 단계에서 한다.

미리보기만 해서는 아무것도 저장되지 않는다. **저장** 버튼을 눌렀을 때 원본과 데이터베이스에 함께 쓴다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/likes-paste-saved.webp" alt="저장 후 화면. 좋아요 18명을 저장했습니다 안내와 함께, 붙여넣기 기록 표에 게시물, 붙여넣은 시각, 인원 18, API 좋아요 수 20, 완료율 90.0%, 방식 HTML(링크)가 보인다" caption="저장한 뒤의 붙여넣기 기록(가짜 데이터)" %}

## 저장: 스키마 버전 5

데이터베이스에 표 두 개를 더했다. 버전 4 데이터베이스는 열 때 자동으로 올라간다.

| 표 | 내용 |
|---|---|
| `like_pastes` | 붙여넣기 한 번이 한 행. 게시물, 원본 내용의 해시, 원본 파일 위치, 방식(HTML/글자), 저장 시각, 인원, 그때의 API 좋아요 수 |
| `post_likers` | 그 붙여넣기에 있던 사람. 순서, 아이디, 표시 이름, 추출 방법 |

원본은 지난 단계들처럼 날짜 폴더에 그대로 보관한다. 원본 파일 쓰기와 데이터베이스 저장은 한 번에 처리해서, 중간에 실패하면 둘 다 남기지 않는다.

같은 게시물에 같은 내용을 다시 붙여넣으면 저장하지 않고 "이미 저장한 붙여넣기"라고 알린다. 며칠 뒤 좋아요가 늘어 다시 붙여넣으면 새 기록으로 쌓고, 그 게시물의 **현재 좋아요 목록은 가장 최근 붙여넣기**로 본다.

```python
def latest_likers(conn: sqlite3.Connection, media_id: str) -> list[Liker]:
    """게시물의 현재 좋아요 목록: 가장 최근 붙여넣기에 있던 사람."""
    return [
        Liker(*row)
        for row in conn.execute(
            """
            SELECT position, username, display_name, method FROM post_likers
            WHERE paste_id = (SELECT max(id) FROM like_pastes WHERE media_id = ?)
            ORDER BY position
            """,
            (media_id,),
        )
    ]
```

좋아요를 취소한 사람을 따로 기록하는 일과, 아이디를 계정 정보와 연결하는 일은 랭킹 단계로 미뤘다.

## 캡처를 만들다 찾은 문제

테스트는 모두 통과했는데, Claude Code가 블로그용 캡처를 만드는 중에 문제가 하나 보였다. 게시물 주소를 넣고 **바로** 붙여넣으면, 화면에는 게시물이 골라져 있는데 프로그램 안에서는 선택이 풀려 있었다.

주소로 게시물을 찾으면 프로그램이 선택 상자의 값을 바꿔 골라 준다. 그런데 그 직후 붙여넣기로 화면이 다시 그려질 때, 브라우저 쪽에 남아 있던 예전 값이 그 선택을 지웠다. 그래서 주소로 찾은 게시물마다 선택 상자를 새로 만들고, 그 게시물을 처음 값으로 두도록 고쳤다. 고친 뒤에는 캡처를 네 번 연속으로 만들어 같은 문제가 다시 나오지 않는 것을 확인했다.

## 실제 데이터로 확인하기

개발할 때 쓴 HTML은 진짜 인스타그램에서 복사한 것이 아니라 Claude Code가 가정해서 만든 가짜였다. 그래서 실제 붙여넣기의 구조를 따로 확인해야 했다.

지난 단계의 `show_raw_fields.py`를 넓혀서, 저장한 붙여넣기 원본도 읽게 했다. 링크 수, 주소 형태별 수, 글자 줄 수, 버튼 글자 줄 수, 추출 인원만 출력하고 아이디·이름·주소는 출력하지 않는다. Claude Code는 개발 중 실제 데이터 폴더를 열지 않는 규칙이라, 이 명령은 내가 PowerShell에서 직접 실행했다.

```powershell
.venv\Scripts\python.exe show_raw_fields.py (Get-ChildItem data\raw\*\likes-* | Sort-Object LastWriteTime | Select-Object -Last 1).FullName
```

좋아요가 몇 개뿐인 게시물로 해 본 결과는 다음과 같다.

- **방식**: HTML로 들어왔다. 링크를 받으려고 칸을 따로 만든 것이 의미가 있었다.
- **링크**: 한 사람마다 같은 프로필로 가는 절대 주소 링크가 **두 개**씩 있었다. 프로필 사진과 아이디에 각각 링크가 걸린 것으로 보인다. 같은 사람을 한 번만 세는 규칙 덕분에 인원이 맞게 나왔다. 상대 주소나 프로필이 아닌 링크는 없었다.
- **글자**: 한 사람마다 아이디와 표시 이름 두 줄이었고, "팔로우" 같은 버튼 글자는 복사되지 않았다. 표시 이름도 실제와 같았다.
- **인원**: 붙여넣은 인원과 API 좋아요 수가 같았다.

가정해서 만든 테스트 HTML에는 상대 주소, 프로필이 아닌 링크, 버튼 글자를 일부러 섞어 두었는데, 실제 구조는 그보다 단순했다. 실제 숫자와 아이디는 이 글에 적지 않았다.

## 확인한 방법

- **테스트**: 238개(8단계 179개에 새로 59개)이고, 모두 통과한 뒤 커밋됐다. 새 테스트는 주소 판단과 표시 이름 규칙, 깨진 HTML, 글자만 붙여넣은 경우와 확인 필요 표시, 주소로 게시물 고르기, 완료율 문장, 같은 내용 다시 넣기와 다른 내용 쌓기, 체크를 푼 사람 제외, 저장 중 실패했을 때 아무것도 남지 않는지, 버전 4 데이터베이스의 업그레이드, 게시물이 없을 때의 안내와 붙여넣기 화면을 검사한다.
- **가짜 데이터 실행**: 위 화면처럼 "붙여넣은 18명 / API 좋아요 수 20 → 수집 완료율 90.0%"가 나왔다. 가짜 HTML에는 링크 39개가 있었고, 그중 프로필 링크 36개에서 18명을 찾았다.
- **실제 브라우저**: Claude Code가 가짜 페이지에서 실제로 Ctrl+C, Ctrl+V를 해서 붙여넣기 칸이 동작하는 것을 확인했다. 2,000명 분량의 가짜 목록(약 1,864만 글자)도 2.3초 만에 처리됐다.
- **실제 데이터**: 위에 적은 대로 좋아요가 적은 게시물에서 인원과 표시 이름이 맞았다.
- **아직 확인하지 못한 것**
  - **긴 목록**: 좋아요가 많은 게시물이 아직 없어 확인하지 못했다. 목록을 끝까지 펼쳐도 화면에서 벗어난 사람이 복사에서 빠질 수 있다. 그렇다면 수집 완료율이 낮게 나올 것이다.
  - 나눠서 붙여넣은 목록은 합치지 않는다. 긴 목록에서 빠지는 사람이 생기면 합치는 기능을 다시 생각한다.

## 다음 글

이제 랭킹에 쓸 재료가 모두 모였다. 좋아요(붙여넣기), 댓글·태그(Graph API), 내가 남긴 좋아요·댓글(내보내기 ZIP)이다. 다음 글에서는 이것을 사람별로 모아 **교류 랭킹**과 기간별 변화를 만든다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
