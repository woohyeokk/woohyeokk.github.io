---
layout: single
title: "1. 인스타그램 팔로우·교류 분석 프로그램 — 개발 환경과 저장소 준비"
categories: [study]
permalink: /study/instagram-analyzer-01-setup/
series: instagram-analyzer
series_part: 1
series_label: "개발 환경 준비"
---

- **사용 도구** Python 3.12, Git, GitHub Desktop, Claude Code, Streamlit
- **이전 글** [0. 기획]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})

[기획 글]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})에서 프로그램은 Python으로 만들고, 화면은 Streamlit으로 보여주기로 정했다. 이번에는 코드를 쓰기 전 단계로, PC에 개발 도구를 설치하고 코드 저장소를 만든 뒤 빈 화면 하나를 띄우는 데까지 진행했다.

코드 작성은 **Claude Code**에게 맡기기로 했다. Claude Code는 터미널에서 실행하는 AI 코딩 도구로, 내 PC의 저장소 폴더 안에서 직접 파일을 만들고 명령을 실행한다. 이번 프로젝트로 처음 써 본다.

## 필요한 도구 설치

설치한 도구는 세 가지다.

| 도구 | 용도 |
|---|---|
| Python | 프로그램을 작성하고 실행하는 언어 |
| Git for Windows | 버전 관리. Claude Code가 Windows에서 명령을 실행할 때 Git Bash를 쓸 수 있게 해 준다 |
| Claude Code | 저장소 안에서 코드를 작성하고 실행하는 AI 도구 |

Python은 공식 사이트의 Windows 설치 파일로 설치하면서 **Add python.exe to PATH**를 체크했다. Claude Code는 PowerShell에서 공식 설치 명령 한 줄로 설치했다.

```powershell
irm https://claude.ai/install.ps1 | iex
```

`irm`이 claude.ai에서 설치 스크립트를 받아 오고, `iex`가 그 스크립트를 실행한다. 스크립트는 Claude Code 실행 파일을 내 사용자 폴더 아래에 설치한다.

### 설치는 됐는데 `claude`를 찾지 못했다

설치 메시지는 성공이라고 나왔지만, 바로 `claude --version`을 입력하자 "'claude' 용어가 cmdlet, 함수, 스크립트 파일 또는 실행할 수 있는 프로그램 이름으로 인식되지 않습니다"라는 오류가 났다.

설치 메시지를 다시 읽어 보니 원인이 적혀 있었다. 실행 파일이 설치된 폴더(`C:\Users\<사용자>\.local\bin`)가 **PATH**에 없다는 안내였다. PATH는 Windows가 명령어를 찾을 때 뒤져 보는 폴더 목록이다. 프로그램이 설치돼 있어도 그 폴더가 목록에 없으면 이름만으로는 실행할 수 없다.

해결 방법은 이랬다.

1. Windows 검색에서 **계정의 환경 변수 편집**을 연다.
2. 사용자 변수의 **Path** → **편집** → **새로 만들기**에서 위 폴더 경로를 추가한다.
3. 열려 있던 PowerShell 창을 모두 닫고 새 창을 연다.

새 창에서는 세 도구의 버전이 모두 정상적으로 나왔다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/setup-versions.webp" alt="PowerShell에서 python, git, claude의 버전을 확인한 화면" caption="Python 3.12.10, Git 2.56.1, Claude Code 2.1.346이 설치된 것을 확인했다." %}

## 코드 저장소 만들기

코드는 블로그 저장소와 분리해 새 공개 저장소 [instagram-analyzer](https://github.com/woohyeokk/instagram-analyzer)에 두기로 했다. 블로그 글에서 코드 링크를 걸 수 있고, 블로그 사이트 빌드와 섞이지도 않는다.

GitHub Desktop에서 **File → New repository**로 저장소를 만들고, **Git ignore**는 Python 템플릿을 골랐다. 이 템플릿에는 Python 실행 중에 생기는 캐시 파일이나 가상환경 폴더처럼 저장소에 올리지 않아야 할 파일 목록이 미리 들어 있다. **Publish repository**를 누를 때는 공개 저장소로 올리기 위해 private 체크를 해제했다.

## Claude Code에게 프로젝트 원칙 알려 주기

Claude Code는 저장소 맨 위의 `CLAUDE.md` 파일을 작업 기준으로 읽는다. 그래서 첫 작업을 맡기기 전에 기획 단계에서 정한 내용을 이 파일에 정리해 넣었다.

- 인스타그램에 직접 접속해 데이터를 긁어오는 코드는 만들지 않는다. 데이터는 공식 내보내기 파일, 공식 Graph API, 내가 직접 복사한 내용으로만 받는다.
- 이 저장소는 공개 저장소이므로 실제 데이터와 API 토큰은 절대 커밋하지 않는다.
- 테스트와 예시는 가짜 데이터로만 만든다.
- 작업은 작은 단계로 나누고, 단계마다 무엇을 바꾸고 어떻게 확인했는지 한국어로 정리한다.
- 커밋은 내가 GitHub Desktop으로 직접 한다.

## 첫 작업 지시

저장소 폴더에서 `claude`를 실행하면 처음에 화면 색상 선택, 로그인, 폴더 신뢰 여부를 차례로 묻는다. 내가 만든 저장소라 폴더를 신뢰한다고 답했다. 그다음 아래 지시를 보냈다.

```text
CLAUDE.md를 읽고 1단계 개발 환경을 준비해줘.
1) .venv 가상환경을 만들고 streamlit, pytest를 설치한 뒤 requirements.txt에 적어줘.
2) .gitignore에 data/, *.db, .env, .streamlit/secrets.toml이 무시되도록 추가해줘.
3) 폴더 구조를 만들어줘: app.py(Streamlit 시작 파일), src/ 안의 패키지, tests/, tests/fixtures/, data/(빈 폴더, 커밋 제외)
4) app.py는 "인스타그램 팔로우·교류 분석" 제목과 "준비 중" 문구만 보여주게 해줘.
5) 마지막에 만든 파일과 실행 방법을 한국어로 짧게 정리해줘. 커밋은 하지 마.
```

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/setup-claude-first-task.webp" alt="Claude Code에 첫 작업을 지시하자 가상환경을 만들고 패키지를 설치하는 명령을 실행하는 화면" caption="지시를 보내자 Claude Code가 가상환경을 만들고 streamlit과 pytest를 설치하기 시작했다. 설치에만 2분 정도 걸렸다." %}

### 무엇이 만들어졌나

작업은 3분 정도 걸렸다. Claude Code가 정리한 결과는 다음과 같았다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/setup-claude-summary.webp" alt="Claude Code가 만든 파일, 확인한 방법, 실행 방법을 한국어로 정리한 화면" caption="Claude Code의 작업 정리. 바꾼 것, 확인한 방법, 실행 방법이 나뉘어 있다." %}

```text
instagram-analyzer/
├─ app.py                      Streamlit 시작 파일
├─ requirements.txt            streamlit, pytest 버전 고정
├─ pytest.ini                  테스트 설정
├─ CLAUDE.md
├─ src/instagram_analyzer/     앞으로 핵심 로직이 들어갈 패키지
├─ tests/                      테스트
│  └─ fixtures/                가짜 데이터를 둘 폴더
└─ data/                       실제 데이터를 둘 폴더 (커밋 제외)
```

가장 신경 쓴 부분은 `.gitignore`다. 원래 Python 템플릿 맨 아래에 실제 데이터와 비밀 정보가 저장될 경로를 따로 묶어 추가했다.

```text
# === instagram-analyzer: 실제 데이터와 비밀 정보는 절대 커밋하지 않는다 ===
data/
*.db
.env
.streamlit/secrets.toml
```

`data/`에는 앞으로 인스타그램 내보내기 파일과 데이터베이스가 쌓이고, `.env`와 `secrets.toml`에는 API 토큰을 둘 예정이다. Claude Code는 이 규칙을 추가만 하지 않고, `git check-ignore` 명령으로 이 경로의 파일들이 실제로 무시되는지까지 확인했다.

요청하지 않은 파일도 하나 생겼다. `pytest.ini`다.

```ini
[pytest]
testpaths = tests
pythonpath = src
```

코드는 `src/` 안에, 테스트는 `tests/` 안에 따로 두었기 때문에, 이 설정이 없으면 테스트가 `src/` 안의 패키지를 찾지 못한다. 패키지를 불러올 수 있는지 확인하는 간단한 테스트 하나도 함께 만들어졌고, `pytest`를 실행하자 통과했다.

## 첫 화면 띄우기

`app.py`는 아직 제목과 문구 한 줄뿐이다.

```python
import streamlit as st

st.set_page_config(page_title="인스타그램 팔로우·교류 분석")

st.title("인스타그램 팔로우·교류 분석")
st.write("준비 중")
```

가상환경을 따로 켜지 않고, `.venv` 안의 Python으로 바로 Streamlit을 실행했다.

```powershell
.\.venv\Scripts\python -m streamlit run app.py
```

Streamlit을 처음 실행하면 소식 메일을 받을 이메일 주소를 묻는데, 비워 두고 Enter를 누르면 넘어간다. 곧 브라우저가 열리면서 `localhost:8501`에 화면이 나타났다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/setup-streamlit-first.webp" alt="브라우저의 localhost:8501에 '인스타그램 팔로우·교류 분석' 제목과 '준비 중' 문구가 표시된 화면" caption="Streamlit으로 띄운 첫 화면. 몇 줄 안 되는 코드로 웹 화면이 만들어진다." %}

## 커밋 전 확인

GitHub Desktop의 Changes 탭에는 9개 파일이 올라왔다. 커밋하기 전에 `.venv`나 `data` 폴더의 파일이 목록에 없는지부터 확인했다. 둘 다 보이지 않아서 `.gitignore`가 제대로 동작하는 것을 한 번 더 확인할 수 있었다.

`CLAUDE.md`에는 "LF 줄바꿈을 CRLF로 바꾼다"는 노란 경고가 떴다. 줄바꿈 표시 방식이 Mac·Linux(LF)와 Windows(CRLF)에서 다른데, Git이 Windows에서 파일을 꺼낼 때 자동으로 맞춰 준다는 안내라 그대로 커밋했다.

## 다음 글

개발 환경은 준비됐다. 다음 글에서는 인스타그램에서 받은 내보내기 파일을 열어, 팔로워·팔로잉과 좋아요·댓글 기록이 실제로 어떤 구조로 들어 있는지 살펴본다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
