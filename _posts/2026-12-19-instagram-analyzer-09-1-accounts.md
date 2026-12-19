---
layout: single
title: "9-1. 인스타그램 팔로우·교류 분석 프로그램 — 계정 전환과 메뉴 정리"
categories: [study]
permalink: /study/instagram-analyzer-09-1-accounts/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** (추가 작업) 계정마다 데이터 폴더를 나누고 앱 안에서 계정 바꾸기, 다른 계정 ZIP 막기, Streamlit 기본 메뉴 정리
- **사용 기술** Streamlit, SQLite, pytest, Playwright, Claude Code

[지난 글]({{ '/study/instagram-analyzer-09-likes-paste/' | relative_url }})까지 만든 프로그램은 계정 하나만 생각하고 있었다. 지금까지 개발과 확인에 쓴 계정은 개발용으로 만든 계정(이하 B)이다. 그런데 실제로 팔로우 변화를 보고 싶은 계정은 원래 쓰던 본계정(이하 A)이었다.

A는 프로페셔널 계정이 아니라서 Graph API를 쓸 수 없다. 그래도 팔로우 추이(맞팔, 새 팔로워, 사라진 팔로워, 날짜별 비교)는 내보내기 ZIP만으로 돌아가는 기능이라 A에도 쓸 수 있다. 다음 단계로 넘어가기 전에 이 부분을 추가 작업으로 처리했다.

## 그냥 넣으면 안 되는 이유

프로그램은 `data/` 폴더 하나를 계정 하나의 것으로 본다. 데이터베이스, 원본 파일, 토큰이 모두 이 안에 있다.

여기에 A의 ZIP을 넣으면 B의 스냅샷 다음에 A의 스냅샷이 쌓인다. 두 계정의 팔로워는 거의 겹치지 않으니, 직전 스냅샷과 비교하면 A의 팔로워 전부가 "새 팔로워"로, B의 팔로워 전부가 "사라진 팔로워"로 나온다. 게다가 내보내기 ZIP 안에는 어느 계정의 파일인지 적힌 곳이 없다. **파일 이름**(`instagram-<아이디>-날짜-….zip`)에만 아이디가 있다.

처음에는 A 전용 폴더를 여는 실행 파일을 하나 더 만들 생각이었다. 그런데 두 계정을 번갈아 볼 거라면, 인스타그램이나 구글 계정 메뉴처럼 **앱 안에서 계정을 바꾸는** 편이 낫다고 판단해서 그렇게 바꿨다.

## 계정마다 데이터 폴더

- B는 원래 쓰던 `data/`를 그대로 쓴다. 파일을 옮기지 않았다.
- 새로 추가하는 계정은 `data/accounts/<자동 이름>/`을 쓴다. `data/` 안이라 공개 저장소에 올라가지 않는다.
- 계정 목록과 마지막으로 고른 계정은 `data/` 안의 설정 파일에 둔다.

고른 계정은 **브라우저 탭마다 따로** 기억한다. 두 탭에서 서로 다른 계정을 보고 있어도 섞이면 안 되기 때문에, 여러 탭이 함께 쓰는 전역 변수가 아니라 탭마다 따로 있는 `st.session_state`에 둔다. 새로 연 탭은 마지막으로 고른 계정으로 시작한다.

계정을 바꿀 때는 앞 계정에서 고른 비교 날짜, 붙여넣기 미리보기 같은 세션 값을 모두 지운다. B에서 고른 날짜가 A 화면에 남아 있으면 엉뚱한 비교가 되기 때문이다.

```python
def _enter(account_id: str) -> None:
    """앞 계정의 세션 값(비교 날짜, 미리보기, 결과 등)을 모두 지우고 계정을 바꾼다."""
    state = st.session_state
    rounds = {name: state.get(name, 0) + 1 for name in ROUNDS}
    for key in list(state):
        del state[key]
    for name, number in rounds.items():
        state[name] = number
    state["account_id"] = account_id
```

값을 다 지우면서 `ROUNDS`의 번호만 하나씩 올려 남기는 이유는 입력 칸 때문이다. 이 번호는 입력 칸 이름에 붙는데, 0으로 되돌리면 브라우저에 남아 있던 앞 계정의 입력이 다시 나타난다.

## 사이드바 계정 메뉴

사이드바 맨 위에 지금 계정을 보여 준다. 첫 글자가 든 동그라미, 아이디, 그리고 "ZIP + Graph API" 또는 "ZIP만"이라는 설명이다. 누르면 다른 계정과 "계정 추가"가 펼쳐진다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/account-menu.webp" alt="관계 화면. 사이드바 맨 위에 example_user01, ZIP + Graph API 계정이 있고, 펼쳐진 목록에 example_user02, ZIP만 계정과 계정 추가 버튼이 보인다" caption="계정 메뉴를 펼친 모습(가짜 데이터)" %}

- 프로필 사진은 쓰지 않았다. 사진을 보여 주려면 인스타그램에서 그림을 불러와야 하는데, 이 프로그램은 인스타그램에 직접 접속하지 않는다는 원칙이 있다. 대신 계정마다 동그라미 색을 다르게 했다.
- "계정 추가"를 누르면 새 폴더를 만들고 그 계정으로 바꾼 뒤 가져오기 화면을 연다. 계정 삭제는 만들지 않았다.
- **토큰이 없는 계정**에서는 좋아요 붙여넣기 메뉴와 Graph API 받기 버튼을 숨긴다. 좋아요 붙여넣기는 API로 받은 게시물 목록에서 게시물을 골라야 해서, 토큰이 없으면 쓸 수 없다.

Streamlit이 자동으로 그리는 페이지 메뉴는 항상 사이드바 맨 위에 놓인다. 그 위에 계정 메뉴를 둘 수 없어서, Claude Code는 기본 페이지 메뉴를 숨기고 페이지 링크를 직접 그렸다.

## 다른 계정의 ZIP 막기

계정을 나눠도 ZIP을 엉뚱한 계정에 넣는 실수는 여전히 할 수 있다. 그래서 데이터 폴더마다 **처음 가져온 ZIP 파일 이름의 아이디**를 "이 폴더의 계정"으로 데이터베이스에 적고(스키마 버전 6), 그 뒤로 다른 아이디의 ZIP이 들어오면 저장하지 않는다.

```python
def _check_account(conn: sqlite3.Connection, username: str) -> None:
    """처음이면 이 폴더의 계정으로 적고, 이미 적힌 계정과 다르면 거부한다."""
    owner = folder_username(conn)
    if owner is None:
        set_folder_username(conn, username)
    elif owner.lower() != username:
        raise OtherAccountError
```

거부하면 "다른 계정의 ZIP입니다. 사이드바에서 그 계정으로 바꾼 뒤 가져오세요."라는 안내가 나온다. 화면의 가져오기, `data/raw`에서 새 ZIP 찾기, 명령줄의 `import_export.py`가 모두 이 확인을 거친다. 파일 이름에서 아이디를 읽지 못하면 막지 않고 경고만 보여 준다.

이미 쓰던 B의 데이터베이스에는 이 기록이 없다. 그래서 버전 6으로 올릴 때, 예전에 가져온 ZIP들의 파일 이름을 가져온 순서대로 보고 아이디가 있는 첫 번째 것으로 채운다.

```python
def _fill_folder_account(conn: sqlite3.Connection) -> None:
    """버전 6 이전에 가져온 ZIP 가운데 이름에 아이디가 있는 첫 번째 것으로 채운다."""
    for (file_path,) in conn.execute("SELECT file_path FROM imports ORDER BY id").fetchall():
        if username := zip_username(PurePosixPath(file_path).name):
            set_folder_username(conn, username)
            return
```

## 오른쪽 위 메뉴 정리

화면 오른쪽 위의 ⋮ 메뉴와 Deploy 버튼은 Streamlit이 모든 앱에 기본으로 붙이는 것이다. 메뉴에는 테마 선택 말고도 다시 실행, 자동 다시 실행, 캐시 지우기, 인쇄, 화면 녹화가 들어 있다. 이 프로그램을 쓰는 데 필요한 건 테마 선택뿐이고, Deploy는 앱을 Streamlit 클라우드에 올리는 버튼이라 내 PC에서만 쓰는 이 프로그램과 맞지 않는다.

공식 설정인 `client.toolbarMode`부터 확인했다.

- `viewer`: 개발용 항목은 사라지지만 인쇄와 화면 녹화가 남는다.
- `minimal`: 남은 항목이 없어서 **⋮ 메뉴가 통째로 사라진다**. 테마 선택도 같이 없어진다.

그래서 `minimal`로 두고, 페이지 설정에 About 항목을 하나 넣어 메뉴가 다시 나오게 한 뒤, 그 About과 구분선만 CSS로 숨겼다.

```python
st.set_page_config(
    page_title="인스타그램 팔로우·교류 분석",
    layout="wide",
    # toolbarMode가 minimal이면 앱이 정한 항목이 하나는 있어야 ⋮ 메뉴(테마 선택)가 나온다.
    menu_items={"About": "인스타그램 팔로우·교류 분석"},
)
# 메뉴를 나오게 하려고 넣은 About 항목과 그 위의 구분선은 숨겨 테마 선택만 남긴다.
st.html(
    """<style>
    [data-testid="stMainMenuItem-about"], [data-testid="stMainMenuDivider"] { display: none; }
    </style>"""
)
```

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/toolbar-menu.webp" alt="example_user02, ZIP만 계정의 관계 화면. 사이드바에는 관계, 가져오기, 설정만 있고, 오른쪽 위 메뉴에는 System, Light, Dark 테마 선택과 Made with Streamlit v1.68.0 표시만 있다" caption="정리한 메뉴와 토큰이 없는 계정의 화면(가짜 데이터). 좋아요 붙여넣기 메뉴가 보이지 않는다." %}

CSS로 숨기는 방법은 Streamlit의 내부 이름(`data-testid`)에 기대므로, Streamlit을 올리면 다시 확인해야 한다. 지금은 `requirements.txt`에서 버전을 고정해 두었다. 키보드 단축키 R(다시 실행)은 여전히 동작하고, C(캐시 지우기)는 동작하지 않는다.

## 확인한 방법

- **테스트**: 259개(9단계 238개에 새로 21개)이고, 모두 통과한 뒤 커밋됐다. 가짜 계정 두 개(`example_user01`은 ZIP과 토큰, `example_user02`는 ZIP만)로 기록이 섞이지 않는지, 계정을 바꾸면 세션 값이 비워지는지, 다른 아이디 ZIP 거부, 아이디를 못 읽는 파일 이름은 경고 후 허용, 첫 ZIP 저장이 실패하면 폴더의 계정을 정하지 않는지, 버전 5에서 6으로 올릴 때 이름 채우기, 탭마다 따로 기억하기와 마지막 계정 기억, 계정 추가, 토큰의 계정이 다를 때 경고, 한 계정의 데이터베이스가 깨져도 다른 계정은 열리는지, 토큰이 없을 때 받기 버튼이 숨는지를 검사한다.
- **가짜 데이터 실행**: 첫 계정은 "ZIP + Graph API"로 관계·가져오기·좋아요 붙여넣기·설정 메뉴와 팔로워 20명이 보였다. `example_user02`로 바꾸면 "ZIP만"으로 관계·가져오기·설정만 보이고 팔로워는 3명이었다. ⋮ 메뉴에는 System, Light, Dark만 남았다.
- **실제 데이터**: 앱을 다시 켜자 B의 데이터베이스가 버전 6으로 올라갔고, 사이드바에 B의 아이디가 맞게 나왔다. 계정 추가로 A를 만들고 A의 첫 ZIP을 넣었다. 계정 메뉴에 두 아이디가 모두 있고, B는 "ZIP + Graph API"에 좋아요 붙여넣기 메뉴가 있으며, A는 "ZIP만"에 그 메뉴가 없었다.
- **아직 확인하지 못한 것**: A는 아직 ZIP이 하나뿐이라, A의 팔로우 변화는 다음 ZIP을 받아야 볼 수 있다.

## 남겨 둔 것

- **내 계정의 아이디를 바꾸면**: 다음 내보내기 파일 이름에 새 아이디가 들어가서, 앱이 다른 계정의 ZIP으로 보고 막는다. 지금은 앱에서 풀 방법이 없다. 아이디를 바꿀 일이 생기면 "이 계정의 아이디 바꾸기"를 따로 만들 생각이다.
- **명령줄 도구**: `compare_snapshots.py`와 `rename_candidates.py`는 아직 B(`data/`)만 본다. 화면에서는 두 계정 모두 된다.
- **새로고침**: F5를 누르면 마지막으로 고른 계정으로 열린다. 두 탭에서 다른 계정을 보고 있었다면 바뀔 수 있다.

## 다음 글

다음 글에서는 지금까지 모은 좋아요, 댓글, 태그, 내가 남긴 교류를 사람별로 모아 **교류 랭킹**과 기간별 변화를 만든다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
