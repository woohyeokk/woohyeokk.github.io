---
layout: single
title: "12. 인스타그램 팔로우·교류 분석 프로그램 — 회고"
categories: [study]
permalink: /study/instagram-analyzer-12-retrospective/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** 회고 — 만든 것, 일한 방식, 실제 데이터로 확인한 것과 확인하지 못한 것
- **사용 기술** Python 3.12, Streamlit, SQLite, Instagram Graph API, pytest, Playwright, Claude Code

[기획 글]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})에서 정한 기능을 [11번 글]({{ '/study/instagram-analyzer-11-metrics-backup/' | relative_url }})까지 모두 만들었다. 0번부터 11번까지, 중간에 끼운 9-1번과 10-1번까지 열네 편이다. 이 글은 시리즈의 마지막으로, 무엇이 만들어졌고 어떻게 나눠 일했는지, 실제 데이터를 넣어 보고 달라진 것과 끝내 확인하지 못한 것을 정리한다.

## 만든 것

내 PC에서 실행하는 Streamlit 앱이다. 사이드바 맨 위에서 계정을 고르고, 아래 메뉴로 화면을 옮겨 다닌다.

| 화면 | 하는 일 | 글 |
| --- | --- | --- |
| 관계 | 맞팔 여부, 새 팔로워·새 팔로잉, 사라진 팔로워, 내가 언팔로우한 계정, 아이디 변경 후보 확정 | [4]({{ '/study/instagram-analyzer-04-compare/' | relative_url }}) · [5]({{ '/study/instagram-analyzer-05-renames/' | relative_url }}) · [6]({{ '/study/instagram-analyzer-06-screen/' | relative_url }}) |
| 가져오기 | 내보내기 ZIP 넣기, Graph API로 게시물·댓글·태그·계정 숫자 새로 받기 | [2]({{ '/study/instagram-analyzer-02-export-files/' | relative_url }}) · [3]({{ '/study/instagram-analyzer-03-sqlite/' | relative_url }}) · [7]({{ '/study/instagram-analyzer-07-graph-api/' | relative_url }}) · [8]({{ '/study/instagram-analyzer-08-comments-tags/' | relative_url }}) |
| 좋아요 붙여넣기 | 브라우저에서 복사한 좋아요 목록에서 아이디 뽑기, 확인 후 저장 | [9]({{ '/study/instagram-analyzer-09-likes-paste/' | relative_url }}) |
| 랭킹 | 받은 교류와 내가 한 교류를 합친 점수, 기간별 순위와 변화 | [10]({{ '/study/instagram-analyzer-10-ranking/' | relative_url }}) |
| 지표 | 팔로워 추이, ZIP과 API 숫자 비교, 게시물 반응 | [11]({{ '/study/instagram-analyzer-11-metrics-backup/' | relative_url }}) |
| 설정 | 토큰 저장, 랭킹 가중치와 제외 목록, 백업 | [7]({{ '/study/instagram-analyzer-07-graph-api/' | relative_url }}) · [10]({{ '/study/instagram-analyzer-10-ranking/' | relative_url }}) · [11]({{ '/study/instagram-analyzer-11-metrics-backup/' | relative_url }}) |
| 계정 메뉴 | 두 계정을 데이터 폴더를 나눠 관리하고 전환 | [9-1]({{ '/study/instagram-analyzer-09-1-accounts/' | relative_url }}) |

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/screen-relations.webp" alt="관계 화면. 이전 2026-01-05, 이후 2026-02-02 스냅샷을 고르고 팔로워 20명, 팔로잉 14명, 맞팔 7명과 카드 일곱 장이 표시된 모습" caption="처음 만든 화면인 관계 화면(가짜 데이터)" %}

기획 글에서 정한 원칙은 끝까지 지켰다. 프로그램은 인스타그램에 직접 접속하지 않고, 공식 내보내기 파일, 공식 Graph API, 내가 직접 복사한 좋아요 목록만 쓴다. 데이터는 모두 내 PC에만 있다.

마지막 단계를 마친 시점의 [코드 저장소](https://github.com/woohyeokk/instagram-analyzer)를 세어 보면 다음과 같다.

| 항목 | 수 |
| --- | --- |
| 커밋 | 14개(저장소를 만들 때의 첫 커밋 포함) |
| 테스트 | 357개, 모두 통과 |
| Python 코드 | 약 12,600줄(앱 약 7,200줄, 테스트 약 5,500줄, 빈 줄 포함) |
| 데이터베이스 스키마 | 버전 6 |
| 설계 문서(`docs/`) | 8개 |

## 나눠서 일한 방식

| 누가 | 한 일 |
| --- | --- |
| 나 | 만들 기능과 범위 정하기(스토리, 다른 사람 계정 분석은 제외), 좋아요 목록을 복사해 붙여넣는 방식 제안, Meta 개발자 앱 설정과 토큰 발급, 실제 데이터로 결과 확인, 써 보면서 불편한 점 요청(계정 전환, 메뉴 정리) |
| Claude(대화) | 설계 문서와 단계별 작업 지시문 작성, 블로그 글 정리, 코드 저장소에 실제 데이터나 토큰이 올라가지 않았는지 점검 |
| Claude Code | 코드와 테스트 작성, 가짜 데이터로 화면 캡처, 테스트가 통과하면 커밋과 푸시 |

한 단계는 대개 이렇게 돌았다. 설계와 지시문을 정리해 Claude Code에 넘기면, Claude Code가 코드와 테스트를 만들고 테스트가 모두 통과한 뒤 커밋한다. 그다음 내가 실제 데이터로 화면을 열어 보고, 확인한 내용으로 글을 쓴다. 지시문에 없던 세부 결정은 Claude Code가 최종 보고에 따로 적게 해서, 내가 정하지 않은 것이 무엇인지 알 수 있게 했다.

일하는 방식도 도중에 바뀌었다.

- 처음에는 커밋을 내가 GitHub Desktop으로 했다. [4번 글]({{ '/study/instagram-analyzer-04-compare/' | relative_url }})부터는 Claude Code가 커밋과 푸시까지 하고, 대신 커밋 직전에 데이터·DB·ZIP·토큰 파일이 섞여 있지 않은지 검사하게 했다.
- [6번 글]({{ '/study/instagram-analyzer-06-screen/' | relative_url }})부터는 블로그용 화면 캡처도 Claude Code가 가짜 데이터로 앱을 띄워 Playwright로 찍었다.
- [10번 글]({{ '/study/instagram-analyzer-10-ranking/' | relative_url }})부터는 Claude Code를 터미널 대신 데스크톱 앱의 Code 탭에서 썼다.
- 설계 문서의 개발 단계는 0~6단계였는데, 실제로는 1~11단계로 더 잘게 나눠 한 단계에 글 하나씩 남겼다.

## 계획과 달라진 것

- **Graph API 로그인 방식**: 기획 때는 Instagram 로그인 방식을 쓰려 했지만, 새로 만든 Meta 앱에서는 고를 수 없어서 통합 로그인을 썼다([7번 글]({{ '/study/instagram-analyzer-07-graph-api/' | relative_url }})).
- **계정이 둘로**: 대상은 내 계정 하나였는데, Graph API를 쓸 수 없는 다른 계정의 팔로우 추이도 보고 싶어져서 계정마다 데이터 폴더를 나누고 앱 안에서 전환하게 했다([9-1번 글]({{ '/study/instagram-analyzer-09-1-accounts/' | relative_url }})).
- **틀린 판단의 정정**: 7번 글에서는 통합 로그인에서는 게시물 본문이 오지 않는 것으로 보인다고 적었다. 본문이 있는 게시물로 다시 받아 보니 본문은 왔고, 그때 게시물들은 원래 본문이 비어 있었을 뿐이었다. [8번 글]({{ '/study/instagram-analyzer-08-comments-tags/' | relative_url }})에 정정했다.
- **랭킹에서 뺀 것**: 내보내기 ZIP의 "내가 좋아요를 누른 댓글"은 그 파일의 아이디가 댓글 주인인지 확인하지 못해 랭킹에 넣지 않았다.

## 돌아보며 배운 것

**실제 데이터는 예상과 다르다.** 같은 폴더의 팔로워 파일과 팔로잉 파일은 아이디가 들어 있는 위치부터 달랐다([2번 글]({{ '/study/instagram-analyzer-02-export-files/' | relative_url }})). ZIP의 팔로잉 수는 앱과 API에 보이는 수보다 많았는데, 열리지 않는 계정이 ZIP에만 남아 있었기 때문으로 보인다([7번 글]({{ '/study/instagram-analyzer-07-graph-api/' | relative_url }})). 문서나 가짜 데이터로만 만들었다면 둘 다 몰랐을 것이다. 그래서 단계마다 실제 데이터로 한 번씩 열어 보는 과정을 빼지 않았다.

**모르는 것은 모른다고 저장한다.** 사라진 팔로워는 언팔로우, 계정 삭제, 아이디 변경이 같은 모습으로 나타나서 원인을 단정하지 않았다. 아이디 변경도 자동으로 확정하지 않고 후보로 보여 준 뒤 내가 확인하게 했다. 알 수 없는 값은 0이 아니라 빈칸으로 두었다. 0명과 "모름"은 다른 뜻이기 때문이다.

**날짜와 시간대는 끝까지 따라다닌다.** 프로그램은 시각을 UTC로 저장하고, 화면에서 날짜로 묶을 때 한국 시간으로 바꾼다. 랭킹과 지표 테스트에도 한국 시간 자정 근처의 시각을 넣었다. 같은 문제가 블로그에서도 나왔다. 블로그 설정(`_config.yml`)의 `timezone`이 비어 있어 UTC로 처리되다 보니, 한국 시간 새벽에는 그날 날짜의 글이 아직 오지 않은 미래 글로 취급되어 열리지 않았다. `timezone: Asia/Seoul`로 정해 해결했다.

**공개 저장소는 처음부터 조심한다.** 코드 저장소는 공개라서, 실제 데이터와 토큰은 커밋하지 않고 테스트와 블로그 캡처는 가짜 데이터로만 만들었다. 토큰은 만료되지 않고 메시지 권한까지 있어서 코드·로그·화면 어디에도 나오지 않게 했고, 백업에서도 뺐다.

## 끝내 확인하지 못한 것

- **아이디를 바꿔도 팔로우 시각이 그대로인지**: 팔로워·팔로잉의 아이디 변경 후보를 찾는 규칙의 전제인데, 실제 사례로 확인하지 못했다([5번 글]({{ '/study/instagram-analyzer-05-renames/' | relative_url }})).
- **아이디를 바꿔도 댓글 작성자의 IGSID가 그대로인지**: 댓글 쪽 아이디 변경 기록의 전제다([8번 글]({{ '/study/instagram-analyzer-08-comments-tags/' | relative_url }})).
- **답글이 많을 때 이어 받기**: 실제 답글이 하나뿐이라 가짜 응답으로만 검사했다.
- **게시물 댓글 수에 답글이 포함되는지**: 포함된다고 보고 비교한다.
- **다음 페이지 주소가 있는 응답에서 토큰 지우기**: 게시물이 한 페이지라 실제 응답에서는 아직 확인하지 못했다.
- **ZIP과 API의 팔로잉 수 차이의 원인**: 열리지 않는 계정 때문으로 판단했지만 공식 문서로는 확인하지 못했다.

반대로 처음에는 몰랐다가 확인한 것도 있다. 9번 글을 쓸 때는 좋아요가 많은 게시물이 없어 복사에서 빠지는 사람이 있는지 알 수 없었다. 이후 실제 데이터로 확인했을 때 붙여넣기에서 빠진 사람은 없었고, 랭킹 순위도 맞았다.

## 남겨 둔 것

필요해지면 손댈 후보들이다.

- 계정 인사이트(도달, 프로필 방문) 받기
- 내 계정의 아이디를 바꿨을 때 새 ZIP을 받아들이는 기능
- 명령줄 도구(`compare_snapshots.py`, `rename_candidates.py`)도 두 계정 모두 보게 하기
- 변화가 없던 스냅샷 정리

## 마치며

Claude Code는 이번 프로젝트로 처음 써 봤다. 예전 같으면 화면을 만드는 Streamlit, Meta Graph API의 인증 절차, 화면을 자동으로 찍는 Playwright처럼 처음 다루는 프레임워크와 API를 먼저 익혀야 했고, 그것이 시작을 가로막았다. 이번에는 무엇을 만들고 싶은지, 데이터를 어디서 얻을지 정하고 결과가 맞는지 확인하는 데 집중했다. 아이디어만 있으면 낯선 언어나 기술에 가로막히지 않고 AI와 함께 원하는 프로그램을 끝까지 만들 수 있다는 것을 직접 겪으면서, 말로만 듣던 AI의 발전을 새삼 실감했다.

만드는 사이 메타가 AI 에이전트 [Muse](https://about.fb.com/ko/news/2026/12/meta-muse-launch-in-korea/)를 2026년 12월 10일 한국에 출시했다. 직접 써 보니 팔로우 변화 추이와 맞팔하지 않은 계정을 바로 알려 줬다. 이 프로그램으로 하려던 일의 일부가 훨씬 편한 방법으로 제공된 셈이라 솔직히 조금 허탈했다. Muse가 더 일찍 나왔다면 이런 프로젝트는 아예 떠올리지 않았을지도 모른다. 그래도 Muse로 되는 기능만 따라 만든 것은 아니었다. 좋아요·댓글·태그와 내가 한 교류를 합쳐 순위를 매기는 랭킹처럼, 내가 보고 싶던 기능을 원하는 방식으로 새로 더할 수 있었던 점이 재미있었다.

Claude Code로 프로그램을 만들고 Muse로 같은 일을 해 보면서, 생성형 AI 서비스마다 잘하는 일이 다르다는 것도 느꼈다. 여러 회사가 저마다 강점이 있는 모델과 서비스를 내놓고 있으니, 앞으로 프로젝트를 할 때는 하나만 고집하지 않고 상황에 맞는 모델을 골라 함께 쓸 생각이다. 그렇게 해서 쓰고 싶었지만 유료라서 쓰지 못했던 기능이나, 만들고 싶었지만 구현이 어려워 미뤄 둔 것들을 하나씩 직접 만들어 보고 싶다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
