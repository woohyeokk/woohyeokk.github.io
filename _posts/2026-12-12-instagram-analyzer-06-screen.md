---
layout: single
title: "6. 인스타그램 팔로우·교류 분석 프로그램 — 관계 화면"
categories: [study]
permalink: /study/instagram-analyzer-06-screen/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** 관계 화면과 가져오기 화면
- **사용 기술** Streamlit(다중 페이지, AppTest), Playwright, Windows 배치 파일, pytest, Claude Code

[지난 글]({{ '/study/instagram-analyzer-05-renames/' | relative_url }})까지 만든 기능은 모두 명령줄에서 숫자로만 볼 수 있었다. 새 내보내기 ZIP을 받으면 가져오기, 비교, 아이디 변경 후보 찾기 명령을 차례로 실행해야 했고, 후보를 확정할 때도 `confirm 1`처럼 번호를 입력해야 했다. 이번에는 이 과정을 브라우저 화면 하나로 옮겼다.

## 무엇을 넣고 무엇을 미뤘나

화면을 만들기 전에 편의 기능 세 가지를 이번 단계에 넣을지 정했다.

| 기능 | 결정 | 이유 |
|---|---|---|
| 바탕화면에서 아이콘으로 실행 | 넣음 | 실행 파일 하나면 된다 |
| ZIP을 화면에 끌어다 놓으면 가져오기·비교·후보 찾기를 한 번에 | 넣음 | 이게 없으면 화면이 있어도 ZIP을 받을 때마다 명령 세 개를 거쳐야 한다 |
| 프로그램을 열 때 Graph API로 새 데이터 받기 | 미룸 | Graph API는 다음 단계에서 연결한다 |

팔로워·팔로잉 목록은 공식 API로 받을 수 없어서, ZIP을 요청하고 내려받는 일은 앞으로도 직접 해야 한다. 그래서 ZIP을 받은 다음의 일을 최대한 줄이는 쪽을 택했다. 앞으로 할 일은 **실행 파일 더블클릭 → ZIP 끌어다 놓기 → 카드 확인**이 된다.

## 화면 구성

화면은 **관계**와 **가져오기** 두 페이지로 나눴다. 이후 단계에서 랭킹, 지표, 설정 페이지를 같은 방식으로 붙일 수 있게, 진입점인 `app.py`에는 페이지 목록만 두고 각 페이지는 `screens/` 폴더의 파일로 분리했다.

```python
# 새 화면(랭킹·지표·설정)은 screens/에 파일을 만들고 여기에 한 줄을 더한다.
PAGES = [
    st.Page(
        "screens/relations.py",
        title="관계",
        icon=":material/group:",
        url_path="relations",
        default=True,
    ),
    st.Page(
        "screens/imports.py",
        title="가져오기",
        icon=":material/upload_file:",
        url_path="imports",
    ),
]

st.navigation(PAGES, expanded=True).run()
```

화면 파일에는 표시하는 코드만 두고, 표를 만들거나 ZIP 저장 위치를 정하는 일은 `src/instagram_analyzer/`의 함수(`relation_view.py`, `import_flow.py`)로 뺐다. 화면 없이도 pytest로 검사할 수 있게 하려는 것이다. 계산 자체는 4·5단계에서 만든 함수를 그대로 쓴다.

아래 화면은 모두 가짜 데이터로 찍었다. 날짜와 아이디는 실제가 아니다.

## 관계 화면

위에서 비교할 두 스냅샷(이전, 이후)을 고르면 팔로워·팔로잉·맞팔 수와 카드 일곱 장이 나온다. 기본은 가장 최근 두 스냅샷이다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/screen-relations.webp" alt="관계 화면. 이전 2026-01-05, 이후 2026-02-02 스냅샷을 고르고 팔로워 20명, 팔로잉 14명, 맞팔 7명과 카드 일곱 장이 표시된 모습" caption="관계 화면의 첫 모습(가짜 데이터). 위 두 장은 이후 스냅샷의 한쪽만 팔로우하는 계정, 아래 다섯 장은 두 스냅샷 사이의 변화다." %}

몇 가지를 화면에 분명히 적었다.

- **어떤 기준으로 센 수인지**: 위의 인원수는 저장된 아이디 수이고, 중복과 아이디가 없는 항목은 빠진다. 원본 파일의 항목 수를 바로 아래에 함께 적어 두 수가 다르면 알 수 있게 했다.
- **사라진 팔로워의 원인은 모른다**: 언팔로우, 계정 삭제, 비활성화, 아이디 변경이 모두 같은 모습으로 나타나므로 카드 아래에 그렇게 적었다.
- **비교할 수 없는 것은 0명이 아니다**: ZIP에 해당 파일이 없어 계산할 수 없으면 "비교 불가"로 표시한다. 4단계에서 결과를 `None`과 빈 집합으로 구분해 둔 것이 여기서 쓰인다.

카드를 누르면 아래에 그 계정 목록이 나온다. 아이디 검색(부분 일치)과 정렬(최근 팔로우순·아이디순)이 있고, "프로필 열기"를 누르면 인스타그램 프로필로 간다. 팔로우 시각은 한국 시간으로 바꿔 보여주고, 데이터베이스의 값은 그대로 둔다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/screen-list.webp" alt="새 팔로워 카드를 누르고 아이디 검색 칸에 user2를 입력해 8명 중 4명이 표시된 목록" caption="새 팔로워 카드를 누르고 'user2'로 검색한 모습. 전체 8명 중 4명이 남았다." %}

### 화면에서 아이디 변경 확정하기

아이디 변경 카드를 누르면 지난 글에서 만든 후보가 나온다. 쌍마다 두 아이디(둘 다 프로필 링크)와 근거가 된 팔로우 시각, 상태가 보이고, **같은 사람으로 확정**과 **다른 사람** 버튼이 있다. 팔로우 시각이 유지된다는 가정은 아직 확인하지 않았기 때문에, 맨 위에 두 프로필을 직접 열어 확인하라는 안내를 두었다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/screen-renames-before.webp" alt="아이디 변경 후보 화면. example_user31에서 example_user32, example_user33에서 example_user34로 가는 후보 두 쌍과 확정·거절 버튼" caption="확정 전. 후보 두 쌍이 있고, 카드에는 확정 0쌍 · 후보 2쌍 · 모호함 1로 나온다." %}

첫 번째 쌍을 확정하면 카드 숫자가 바로 바뀐다. 이 쌍은 팔로워와 팔로잉 양쪽에서 근거가 잡혔기 때문에 새 팔로워·새 팔로잉·사라진 팔로워·내가 언팔로우한 계정이 각각 1명씩 줄었다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/screen-renames-after.webp" alt="첫 번째 후보를 확정한 뒤의 관계 화면. 새 팔로워 7명, 새 팔로잉 3명, 사라진 팔로워 6명, 내가 언팔로우한 계정 2명, 아이디 변경 확정 1쌍 후보 1쌍" caption="확정 후. 확정한 쌍은 새 계정·사라진 계정에서 빠지고 아이디 변경으로 옮겨 갔다." %}

| 카드 | 확정 전 | 확정 후 |
|---|---|---|
| ① 내가 팔로우하지만 나를 팔로우하지 않는 계정 | 7명 | 7명 |
| ② 나를 팔로우하지만 내가 팔로우하지 않는 계정 | 13명 | 13명 |
| ③ 새 팔로워 | 8명 | 7명 |
| ④ 새 팔로잉 | 4명 | 3명 |
| ⑤ 사라진 팔로워 | 7명 | 6명 |
| ⑥ 내가 언팔로우한 계정 | 3명 | 2명 |
| ⑦ 아이디 변경 | 확정 0쌍 · 후보 2쌍 · 모호함 1 | 확정 1쌍 · 후보 1쌍 · 모호함 1 |

①·②는 한 스냅샷 안의 관계라 확정과 관계없이 그대로다.

## 가져오기 화면

인스타그램에서 받은 ZIP을 화면에 끌어다 놓으면 다음이 한 번에 일어난다.

1. ZIP을 `data/raw/<기준일>/`에 저장한다. 기준일은 3단계와 같은 규칙(파일 이름의 날짜, 없으면 오늘 날짜)으로 정한다.
2. 데이터베이스에 가져온다.
3. 기준일 순서에서 바로 앞 스냅샷과 비교하고, 아이디 변경 후보를 저장한다.
4. 결과를 요약해 보여주고, "관계 화면에서 보기"를 누르면 그 두 스냅샷의 비교가 열린다.

같은 ZIP을 다시 올리면 내용의 해시로 알아보고 "이미 가져온 ZIP입니다"라고만 알린다. 이름은 같은데 내용이 다른 ZIP이면 덮어쓰지 않고 이름 뒤에 `-2`, `-3`을 붙인다. ZIP을 읽지 못하면 이번에 저장한 파일을 지운다. 탐색기로 `data/raw`에 직접 넣은 ZIP은 "폴더에서 찾기"에 나와 버튼으로 가져올 수 있다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/screen-import.webp" alt="가져오기 화면. 기준일 2026-02-02 스냅샷을 가져왔다는 안내, 섹션별 건수 표, 직전 스냅샷과의 비교 결과, 관계 화면에서 보기 버튼, 가져오기 기록 표" caption="가짜 ZIP을 올린 뒤의 요약. 섹션별 건수, 직전 스냅샷과 비교한 결과, 가져오기 기록이 한 화면에 나온다." %}

ZIP을 가져온 뒤 이어지는 부분은 이렇다. 새 ZIP의 기준일이 기존 스냅샷들 사이에 끼어도 되도록, 가장 최근 스냅샷이 아니라 **기준일 순서에서 바로 앞** 스냅샷과 비교한다.

```python
def _finish(conn, result, now):
    """새 스냅샷이면 바로 앞 스냅샷과 비교하고 아이디 변경 후보를 저장한다."""
    if not result.is_new:
        return ImportReport(result)
    snapshots = list_snapshots(conn)
    position = [snapshot.id for snapshot in snapshots].index(result.import_id)
    if position == 0:
        return ImportReport(result)
    previous = snapshots[position - 1]
    save_candidates(conn, previous.id, result.import_id, now)
    return ImportReport(
        result, previous, get_changes(conn, previous.id, result.import_id)
    )
```

## 실행 파일과 설정

저장소 폴더의 `run_app.bat`을 더블클릭하면 가상환경의 Python으로 Streamlit을 띄우고 브라우저가 열린다. 가상환경을 켜는 명령을 따로 입력할 필요가 없다. 가상환경이 없거나 실행이 실패하면 안내를 보여주고 창이 바로 닫히지 않게 멈춘다. 바탕화면에는 이 파일의 바로가기를 만들어 두면 된다.

Streamlit 설정은 `.streamlit/config.toml`에 두었다. 토큰 같은 비밀 값이 없는 파일이라 저장소에 올린다.

```toml
[server]
# 이 PC에서만 접속할 수 있게 한다.
address = "127.0.0.1"
# 올릴 수 있는 ZIP 크기(MB). 기본값 200으로는 사진이 들어간 내보내기가 막힐 수 있다.
# 올린 파일은 통째로 메모리에 올라가므로 더 큰 ZIP은 data/raw에 직접 넣어 가져온다.
maxUploadSize = 1024
# 처음 실행할 때 터미널에서 이메일 입력을 기다리며 멈추지 않게 한다.
showEmailPrompt = false

[browser]
# 사용 통계를 보내지 않는다.
gatherUsageStats = false
```

마지막 두 설정은 실행 파일을 위한 것이다. Streamlit은 처음 실행할 때 터미널에서 이메일을 물어볼 수 있는데, 그러면 바탕화면 아이콘으로 켠 창이 입력을 기다리며 멈춘다.

## 실제 데이터를 열지 않고 만들기

이번에도 설계와 지시문을 주고 Claude Code에게 구현을 맡겼다. 화면 단계라 특히 신경 쓴 것은 **개발 중에 내 실제 데이터를 열지 않는 것**이다.

- 데이터 폴더를 환경 변수(`INSTAGRAM_ANALYZER_DATA_DIR`)로 바꿀 수 있게 해서, 앱 실행·테스트·캡처는 모두 임시 폴더의 가짜 데이터로 했다.
- 위의 화면 사진은 Playwright(헤드리스 Chromium)로 자동으로 찍었다. 가짜 ZIP 두 개를 만들고 앱을 띄워 카드를 누르고, 후보를 확정하고, ZIP을 올리는 장면까지 스크립트(`make_captures.py`)가 한다. 이 스크립트는 데이터 폴더가 실제 `data/`이면 실행을 거부한다.
- 이 규칙과, 단계마다 테스트 결과·가짜 데이터 실행 결과·커밋에 올라간 파일 목록을 보고하라는 규칙을 `CLAUDE.md`에 더했다.

작업 도중 Claude Code의 응답이 한 번 끊겼는데, 그때까지 만든 파일은 남아 있어서 "남은 작업을 이어서 해 달라"는 한 줄로 이어 갈 수 있었다.

## 확인한 방법

- **테스트**: 106개 모두 통과했다(기존 66개 + 새로 40개). 새 테스트는 스냅샷이 0·1·2개일 때, 같은 ZIP을 두 번 올릴 때, 이름은 같고 내용이 다른 ZIP, 기준일이 기존 스냅샷 사이에 끼는 ZIP, 확정 전후 카드 숫자, "비교 불가"가 0명으로 보이지 않는지를 검사한다. Streamlit의 AppTest로 화면 흐름도 가짜 데이터로 검사했다.
- **실행 파일**: 가짜 데이터 폴더를 지정해 실행했을 때 서버가 정상 응답했고 이 PC 주소(127.0.0.1)로만 열렸다. Streamlit 설정이 없는 새 사용자 폴더에서도 이메일 입력을 기다리지 않았다.
- **큰 데이터**: 260MB ZIP 올리기와 5,000명 목록도 동작했다.
- **아직 확인하지 못한 것**: 실제 내보내기 ZIP으로는 실행하지 않았다. 탐색기에서 실행 파일을 더블클릭하는 것과 마우스로 끌어다 놓는 동작 자체는 직접 해 보지 않았다(같은 업로드 칸에 파일을 넣는 방식으로 확인했다). 아이디를 바꿔도 팔로우 시각이 유지된다는 가정도 여전히 확인 전이다.

## 남겨 둔 것

- **열 때 새 데이터 받기**: Graph API를 연결한 뒤 가져오기 화면에 버튼으로 더할 예정이다.
- **랭킹·지표·설정 화면**: 해당 단계에서 페이지를 하나씩 추가한다.
- **내가 남긴 좋아요·댓글의 중복**: 랭킹 단계에서 확정된 아이디 변경 쌍으로 합칠 예정이다.

## 다음 글

팔로우 관계는 내보내기 ZIP으로 볼 수 있게 됐다. 다음 글에서는 Meta 개발자 앱을 만들고 Instagram Graph API를 연결해, 내 게시물과 댓글 같은 교류 데이터를 받을 준비를 한다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
