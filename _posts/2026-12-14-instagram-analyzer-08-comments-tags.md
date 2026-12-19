---
layout: single
title: "8. 인스타그램 팔로우·교류 분석 프로그램 — 댓글·태그 데이터"
categories: [study]
permalink: /study/instagram-analyzer-08-comments-tags/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** 게시물의 댓글·답글과 나를 태그한 게시물 받기, 댓글 작성자 고유 ID로 아이디 변경 기록
- **사용 기술** Instagram Graph API(통합 로그인), Python `urllib`, SQLite, Streamlit, pytest, Claude Code

[지난 글]({{ '/study/instagram-analyzer-07-graph-api/' | relative_url }})에서 Graph API를 연결하고 계정 수치와 게시물 목록을 받았다. 이번에는 같은 "Graph API 새로 받기" 버튼에 **댓글·답글**과 **나를 태그한 게시물**을 더했다. 교류 랭킹에서 쓸 "누가 나에게 댓글을 달고 태그했는가"의 재료다.

## 무엇을 어떻게 받는가

요청을 만들기 전에 Meta 공식 문서에서 엔드포인트, 필드, 제한을 먼저 확인했다.

| 데이터 | 요청 | 확인한 제한 |
|---|---|---|
| 댓글 | `GET /{게시물 ID}/comments` | 한 번에 최대 50개. 최상위 댓글만 오고 답글은 따로 펼쳐야 한다 |
| 답글 | 댓글 요청의 `replies` 필드 확장, 넘치면 `GET /{댓글 ID}/replies` | 댓글과 같은 필드 |
| 나를 태그한 게시물 | `GET /{내 계정 ID}/tags` | 비공개 게시물은 오지 않는다. 다음 쪽 주소(`next`) 없이 커서만 준다 |

댓글마다 받는 필드는 내용, 시각, 아이디, 좋아요 수, 숨김 여부, 그리고 **`from.id`**다. `from.id`는 댓글 작성자의 **IGSID**(Instagram 범위 고유 ID)로, 아이디를 바꿔도 같은 사람임을 알아볼 수 있는 값이다. 내보내기 ZIP에는 이런 고유 ID가 없어서, 기획 단계부터 아이디 변경을 확정할 수 있는 유일한 근거로 생각해 둔 값이다.

받을 수 없는 것도 문서에 적혀 있었다. 내가 "제한"한 사용자의 댓글과 연령 제한 게시물의 댓글은 오지 않는다. 그래서 게시물 정보의 댓글 수와 실제로 받은 댓글 수가 다를 수 있고, 화면에서는 다를 때 두 숫자를 함께 보여 주기로 했다.

요청 수를 줄이려고, 댓글 수가 0인 게시물에는 댓글을 요청하지 않는다.

## 페이지 넘기기: 커서만 주는 목록

7단계에서는 응답에 `paging.next`가 없으면 마지막 페이지로 봤다. 그런데 태그 문서에는 이 목록이 `next` 없이 **커서만** 준다고 적혀 있었다. 이 규칙을 그대로 쓰면 태그는 첫 페이지만 받고 끝난다.

그래서 페이지 넘기기를 함수 하나로 모으고, 커서만 주는 목록은 따로 처리했다. `next`가 없어도 새 커서가 있으면 한 번 더 요청하고, 받은 항목이 없거나 커서가 없거나 이미 쓴 커서면 끝낸다. 지난번처럼 `next` 주소를 그대로 열지 않고 커서만 꺼내 쓰는 것은 같다.

```python
    while True:
        page = _get(token, path, **params)
        items = _items(page)
        pages.append(page)
        paging = page.get("paging") or {}
        after = (paging.get("cursors") or {}).get("after")
        is_new = isinstance(after, str) and after != "" and after not in seen
        if not paging.get("next") and not (cursor_only and items and is_new):
            return pages
        if not is_new:  # 같은 곳을 맴돌지 않게 한다
            raise GraphApiError(BAD_RESPONSE)
        seen.add(after)
        params["after"] = after
```

테스트는 두 모양을 다 넣었다. `next`가 오는 응답과, 커서만 오는 응답이다.

## 태그 권한을 모를 때

지난 글에서 남긴 질문이 있었다. 태그 문서는 Facebook 로그인 기준으로 `pages_read_engagement` 권한도 적고 있어서, 통합 로그인 토큰의 권한만으로 태그를 읽을 수 있는지 알 수 없었다.

실제로 요청해 보기 전에는 알 수 없으니, 태그 요청이 **권한 오류**로 실패해도 받기 전체를 실패로 만들지 않게 했다. 댓글까지는 저장하고, 태그는 "받지 못함"과 이유를 기록한다. 권한이 아닌 다른 오류는 지금처럼 전체를 실패로 처리하고 원본을 남기지 않는다.

```python
def _fetch(stored: StoredToken) -> _Fetched:
    """계정 → 게시물 → 댓글 → 태그 순으로 모두 받는다."""
    token, account_id = stored.token, stored.account_id
    account = get_account(token, account_id)
    media = get_media_pages(token, account_id)
    comments: dict[str, Pages] = {}
    replies: dict[str, Pages] = {}
    for media_id, post in _by_id(media).items():
        if _count(post, "comments_count") == 0:
            continue
        comments[media_id] = get_comment_pages(token, media_id)
        for comment_id, comment in _by_id(comments[media_id]).items():
            if more := get_more_reply_pages(token, comment):
                replies[comment_id] = more
    tags, tags_error = None, None
    try:
        tags = get_tag_pages(token, account_id)
    except GraphPermissionError as error:
        # 지금 토큰 권한으로 태그를 받을 수 있는지 문서로는 알 수 없다. 나머지는 저장한다.
        tags_error = str(error)
    return _Fetched(account, media, comments, replies, tags, tags_error)
```

결과적으로 이 대비는 쓰이지 않았다. 아래에 적은 대로, 실제로 요청해 보니 태그를 받을 수 있었다.

## 저장: 스키마 버전 4

데이터베이스에 표 세 개를 더했다. 버전 3 데이터베이스는 열 때 자동으로 올라가고, 기존 데이터는 그대로다.

| 표 | 내용 |
|---|---|
| `comments` | 댓글·답글 한 개가 한 행. 게시물, 부모 댓글(답글일 때), 작성자 IGSID, 아이디, 내용, 시각 |
| `commenter_usernames` | IGSID와 아이디의 쌍. 처음 본 받기와 마지막으로 본 받기 |
| `tagged_media` | 나를 태그한 게시물 한 개가 한 행. 올린 사람 아이디, 시각, 주소 |

다음에 받을 때 나오지 않은 댓글과 태그는 **지우지 않는다**. 상대가 댓글을 지우거나 태그를 빼면 응답에서 사라지지만, 한 번 있었던 교류는 랭킹에 남기기로 기획 단계에서 정했다. 마지막으로 본 받기 번호(`last_sync_id`)를 함께 저장해 두었으니, 사라진 것은 나중에 따로 구분할 수 있다.

원본도 지난 단계처럼 받은 시각 폴더에 그대로 보관한다. 댓글, 답글, 태그 응답이 각각 파일로 들어가고, 토큰은 모두 지운 상태다.

## 댓글 작성자의 아이디 변경

5단계에서 만든 아이디 변경 기능은 팔로우 시각이 같은 계정을 **후보**로만 보여 줬다. ZIP에는 고유 ID가 없어서 사용자가 직접 확인해야 했다.

댓글 작성자는 다르다. IGSID가 같은데 아이디가 다르면 같은 사람이 아이디를 바꾼 것이므로, 후보가 아니라 **확정**으로 본다. `commenter_usernames`에서 같은 IGSID의 아이디를 처음 본 순서대로 늘어놓고, 바로 앞 아이디와 다르면 변경으로 꺼낸다.

```sql
SELECT from_id, old_username, username, fetched_at
FROM (
    SELECT from_id, username, first_sync_id,
           lag(username) OVER (
               PARTITION BY from_id ORDER BY first_sync_id, rowid
           ) AS old_username
    FROM commenter_usernames
) JOIN api_syncs ON api_syncs.id = first_sync_id
WHERE old_username IS NOT NULL
ORDER BY first_sync_id, from_id
```

팔로우 시각으로 찾은 후보와 IGSID로 찾은 변경은 지금은 합치지 않았다. 두 기록을 어떻게 함께 보여 줄지는 랭킹 단계에서 정한다.

## 화면

새 페이지는 만들지 않았다. 가져오기 화면의 받기 결과에 댓글과 태그 줄을 더했고, 받은 기록 표에도 "댓글", "태그" 열을 더했다.

{% include figure class="project-figure" image_path="/assets/images/study/instagram-analyzer/graph-comments-tags.webp" alt="가져오기 화면. Graph API 새로 받기 결과에 받은 게시물 7개, 받은 댓글 62개(답글 5개 포함), 댓글 단 사람 13명, 게시물 정보의 댓글 수 합계 63개, 나를 태그한 게시물 3개, 팔로워 21명, 팔로잉 14명이 보이고, 아래 Graph API 받은 기록 표에 댓글 62, 태그 3 열이 있다" caption="댓글·태그를 받은 결과(가짜 데이터). 게시물 정보의 댓글 수와 받은 수가 다르면 함께 보여 준다." %}

가짜 데이터에서는 게시물 정보의 댓글 수 합계(63개)와 받은 댓글 수(62개)가 달라서, 두 숫자가 함께 나온다.

## 실제 데이터로 확인하기

이번에도 개발 중에는 실제 토큰으로 API를 부르지 않았다. 그 대신 받은 원본에서 **필드 이름과 그 필드가 있는 항목 수만** 출력하는 도구 `show_raw_fields.py`를 만들게 했다. 값은 하나도 출력하지 않아서, 다른 사람의 아이디나 댓글 내용을 보지 않고도 어떤 필드가 왔는지 확인할 수 있다.

처음 받았을 때는 확인할 것이 거의 없었다. 개발용 계정의 게시물에 다른 사람이 단 댓글이 하나도 없어서 댓글 요청 자체가 일어나지 않았다. 태그 파일은 만들어졌지만 항목이 0개였다. 그래도 이것으로 **태그를 지금 권한으로 읽을 수 있다**는 것은 확인됐다. 권한이 없었다면 오류로 기록되고 파일이 생기지 않는다.

나머지를 확인하려고 지인에게 내 게시물에 댓글을 달고, 공개 게시물에 내 계정을 태그해 달라고 부탁했다. 그 댓글에는 내 계정으로 답글을 달고, 본문이 비어 있던 내 게시물 하나에는 본문을 넣었다. 다시 받아서 확인한 결과는 다음과 같다.

- **댓글**: `from.id`와 `from.username`이 왔다. 기획 단계부터 기대한 댓글 작성자의 고유 ID를 실제로 받을 수 있다.
- **답글**: 댓글 응답의 `replies` 안에 함께 왔다. 내 계정이 단 답글에도 `from.id`가 있었다. 답글이 하나뿐이라 나머지 답글을 따로 받는 요청은 일어나지 않았다.
- **태그**: 게시물 주소, 시각, 종류, 좋아요·댓글 수, `username`이 왔다. 문서에는 `username`이 누구의 아이디인지 설명이 없었는데, 원본 파일에서 값을 보니 태그한 게시물을 올린 지인의 아이디였다. 프로그램이 이 값을 올린 사람으로 저장하는 것이 맞다.
- **본문(`caption`)**: 본문을 넣은 게시물에서는 왔다. 지난 글에서 "통합 로그인에서는 본문이 오지 않는 것으로 보인다"고 적었는데, 그때 게시물들은 원래 본문이 비어 있었다. 본문이 없으면 필드가 빠질 뿐이고, 통합 로그인에서도 본문은 받을 수 있다.

## 확인한 방법

- **테스트**: 179개(7단계 153개에 새로 26개)이고, 모두 통과한 뒤 커밋됐다. 새 테스트는 댓글·답글·태그의 페이지 넘기기와 같은 커서 반복 방지, 저장된 원본 어디에도 토큰이 없는지, 태그 권한 오류 때 댓글은 저장되는지, 그 밖의 오류 때 원본이 남지 않는지, 버전 3 데이터베이스의 자동 업그레이드, 두 번 받아도 중복 없이 갱신되는지, 사라진 댓글이 남아 있는지, IGSID로 찾은 아이디 변경, 화면 문장을 검사한다.
- **가짜 데이터 실행**: 위 화면처럼 댓글 62개(답글 5개 포함), 댓글 단 사람 13명, 태그 3개가 나왔다.
- **실제 연결**: 위에 적은 대로 댓글, 답글, 태그, 본문을 모두 받았고, 태그의 `username`은 원본 파일에서 직접 확인했다. 실제 숫자와 아이디는 이 글에 적지 않았다.
- **아직 확인하지 못한 것**
  - 아이디를 바꿔도 IGSID가 그대로인지. 아이디 변경 기록의 전제라서, 댓글을 단 계정의 아이디를 바꿔 다시 받아 볼 생각이다.
  - 답글이 많을 때 `/{댓글 ID}/replies`로 이어 받는 부분. 실제 답글이 하나라 가짜 응답으로만 검사했다.
  - 게시물의 댓글 수에 답글이 포함되는지. 포함된다고 보고 비교한다.

## 남겨 둔 것

- **내가 단 댓글 구분**: 내 답글도 그대로 저장했다. 랭킹에서 나를 빼는 것은 랭킹 단계에서 한다.
- **확인용으로 받은 교류**: 이번에 부탁한 댓글과 태그도 실제 데이터로 쌓였다. 랭킹에서 뺄지는 그때 정한다.
- **멘션**: 본문이나 댓글에서 나를 언급(@)한 것은 Webhook이 필요해 이번 범위에서 뺐다.

## 다음 글

다음 글에서는 API로 받을 수 없는 **좋아요 누른 사람** 목록을 다룬다. 브라우저에서 직접 복사해 붙여넣은 목록에서 아이디를 뽑아 게시물별로 저장한다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
