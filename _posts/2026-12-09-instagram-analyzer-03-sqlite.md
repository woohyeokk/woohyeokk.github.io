---
layout: single
title: "3. 인스타그램 팔로우·교류 분석 프로그램 — SQLite에 날짜별로 쌓기"
categories: [study]
permalink: /study/instagram-analyzer-03-sqlite/
---

- **시리즈** [인스타그램 팔로우·교류 분석 프로그램]({{ '/study/instagram-analyzer-00-plan/' | relative_url }})
- **이번 단계** SQLite 데이터베이스 설계와 저장
- **사용 기술** Python(sqlite3, hashlib), SQLite, pytest, Claude Code

[지난 글]({{ '/study/instagram-analyzer-02-export-files/' | relative_url }})에서 내보내기 ZIP을 읽을 수 있게 됐다. 하지만 읽기만 해서는 "새 팔로워"나 "나를 언팔로우한 사람"을 알 수 없다. 이런 기능은 모두 **지난번 목록과 이번 목록의 차이**에서 나오기 때문이다. 그래서 이번에는 ZIP을 받을 때마다 그 시점의 목록을 차곡차곡 쌓아 둘 데이터베이스를 만들었다.

데이터베이스는 SQLite를 골랐다. 파일 하나(`data/app.db`)로 동작하고 별도 서버가 필요 없으며, Python에 기본으로 들어 있다. 내 PC에만 데이터를 두는 이 프로그램에 잘 맞는다.

## 먼저 정한 규칙

이번에도 코드보다 설계 문서([`docs/db-design.md`](https://github.com/woohyeokk/instagram-analyzer/blob/main/docs/db-design.md))를 먼저 썼다. 테이블보다 먼저 정한 것은 다음 다섯 가지 규칙이다.

1. **원본은 그대로 둔다.** ZIP은 `data/raw/<날짜>/`에 두고, 데이터베이스에는 경로와 해시만 적는다. "새 팔로워" 같은 결과는 저장하지 않고 그때그때 계산한다. 나중에 계산 방법을 고쳐도 처음부터 다시 계산할 수 있게 하려는 것이다.
2. **스냅샷을 쌓는다.** ZIP을 넣을 때마다 그 시점의 팔로워·팔로잉 목록을 통째로 저장하고, 이전 기록은 지우지 않는다.
3. **"파일 없음"과 "0개"를 구분한다.** 지난 글에서 읽기 단계에 넣은 구분을 데이터베이스에도 남긴다.
4. **같은 ZIP은 한 번만 저장한다.**
5. **ZIP 하나는 한 번에 저장한다.** 중간에 실패하면 아무것도 남기지 않는다.

## 테이블 구조

```text
imports          가져온 ZIP 한 개 = 한 행 (해시, 경로, 기준일, 가져온 시각)
 ├─ sections     그 ZIP에 실제로 있던 섹션과 항목 수
 └─ relation_items
                 그 시점의 팔로워·팔로잉·최근 언팔로우 등 목록 (ZIP마다 전체)
accounts         아이디 한 개 = 한 행
my_activity      내가 남긴 좋아요·댓글 (처음 본 것만 누적)
```

### 스냅샷마다 전체 저장 vs 처음 본 것만 저장

팔로워·팔로잉 목록(`relation_items`)은 **그 시점에 누가 있었는지**가 중요하다. 그래서 ZIP마다 전체를 저장한다. 같은 사람이 여러 날짜에 반복해서 저장되지만, 그래야 두 날짜를 골라 비교할 수 있다.

반대로 내가 남긴 좋아요·댓글(`my_activity`)은 이미 일어난 **사건의 기록**이다. 다음 ZIP에도 같은 기록이 또 들어 있을 텐데, 매번 저장하면 같은 좋아요가 여러 번 센 것처럼 된다. 그래서 처음 본 것만 추가한다.

같은 기록인지는 종류, 상대, 시각, 주소, 댓글 내용이 모두 같은지로 판단한다. 여기서 SQLite의 특징 하나를 고려해야 했다. `UNIQUE` 제약은 `NULL`끼리를 **서로 다른 값**으로 본다. 내 댓글 기록에는 게시물 주소가 없어서(`NULL`) 그대로 두면 같은 댓글이 계속 중복 저장된다. 그래서 빈 값을 빈 문자열로 바꿔서 비교하는 인덱스를 만들었다.

```sql
CREATE UNIQUE INDEX my_activity_unique ON my_activity (
    kind,
    ifnull(account_id, ''),
    ifnull(event_time, ''),
    ifnull(url, ''),
    ifnull(text, '')
)
```

### "파일 없음"을 남기는 방법

`sections` 테이블에는 **ZIP에 실제로 있던 섹션만** 기록한다. 팔로워 파일이 빠진 ZIP이면 `followers` 행이 아예 없다. 다음 단계에서 두 날짜를 비교할 때 이 행이 없는 날은 팔로워 비교에서 빼면 된다. 이렇게 하면 파일 하나가 빠졌다고 "팔로워 전원이 언팔로우했다"는 잘못된 결과가 나오지 않는다.

### 기준일은 어디서 정하나

스냅샷마다 "언제의 목록인지"가 필요하다. 내보내기 ZIP의 파일 이름에는 요청한 날짜가 들어 있어서(`instagram-<아이디>-YYYY-MM-DD-….zip`) 이걸 1순위로 쓴다. 이름에 날짜가 없으면 넣어 둔 폴더 이름(`data/raw/YYYY-MM-DD/`)을, 그것도 없으면 가져온 날짜를 쓴다.

## 만들어진 코드

이번에도 설계 문서를 Claude Code에게 주고 `db.py`(연결과 테이블 생성), `importer.py`(ZIP 저장), `import_export.py`(실행용 명령)를 만들게 했다. 핵심인 `import_zip`의 흐름은 이렇다. 길어서 일부를 줄였다.

```python
def import_zip(conn, zip_path, data_dir, now=None):
    zip_path = Path(zip_path).resolve()
    now = now or datetime.now(UTC)

    sha256 = _sha256(zip_path)
    if existing := _find_import(conn, sha256):  # 같은 ZIP이면
        return existing                          # 저장하지 않고 기존 결과를 돌려준다
    # ... data/ 안의 ZIP인지 확인 ...

    data = read_export(zip_path)
    snapshot_date = snapshot_date_for(zip_path, now)
    with transaction(conn):                      # 여기서부터 한 번에 저장
        import_id = ...  # imports에 한 행 추가
        for section in (*RELATION_SECTIONS, *ACTIVITY_KINDS):
            if section not in data.found:        # ZIP에 없던 섹션은
                continue                         # sections에 남기지 않는다
            items = getattr(data, section)
            # ... sections에 개수 기록, 목록 또는 내 활동 저장 ...
```

`transaction`은 블록 안에서 오류가 나면 그때까지 쓴 내용을 모두 되돌린다. 테스트에서 마지막 섹션을 저장할 때 일부러 오류를 내 봤는데, 모든 테이블이 비어 있었다. 같은 ZIP을 다시 넣었을 때도 정상적으로 저장됐다.

### 문서에 없어서 Claude Code가 정한 것

설계 문서에 적지 않은 상황은 Claude Code가 정하고 정리 내용에 이유를 적어 두었다. 읽어 보고 그대로 두기로 했다.

- **아이디가 없는 항목**: 팔로우 목록에서는 저장하지 않고 개수만 알린다.
- **한 목록에 같은 계정이 여러 번 나올 때**: 가장 최근 항목만 남기고 "중복 N"으로 알린다.
- **`data/` 밖의 ZIP**: 저장하지 않고 `data/raw/<날짜>/`에 넣으라고 안내한다.
- **예전 ZIP을 나중에 넣을 때**: 그 계정을 처음 본 날짜를 더 이른 날짜로 고친다.

한계도 하나 짚어 주었다. 지금은 아이디로만 계정을 구분해서, 누군가 아이디를 바꾸면 그 사람에게 남긴 좋아요가 다음 ZIP에서 새 기록으로 한 번 더 저장될 수 있다. 5번 글(아이디 변경)에서 함께 다룰 문제다.

## 확인한 방법

**가짜 데이터 테스트** — 테스트 16개를 추가해 지난 단계와 합쳐 36개가 모두 통과했다. 가짜 ZIP으로 실행하면 이런 결과가 나온다.

```text
$ python import_export.py <첫 번째 ZIP>
새로 저장함 (기준일 2026-12-01)
팔로워: 2
팔로잉: 3
...

$ python import_export.py <같은 ZIP 다시>
이미 가져옴 (기준일 2026-12-01)
...

$ python import_export.py <팔로워 파일이 빠진 ZIP>
새로 저장함 (기준일 2026-12-02)
팔로워: 파일 없음
팔로잉: 3
...
```

**실제 파일** — 내 ZIP을 두 번 넣었다. 처음에는 "새로 저장함", 두 번째에는 "이미 가져옴"이 나왔고, 두 번째 실행 뒤에도 모든 테이블의 행 수가 그대로였다. 저장된 목록 항목 수는 섹션별 개수의 합과 같았고, 데이터베이스에서 계산한 맞팔 수도 지난 글의 확인용 명령과 같았다. `data/app.db`가 커밋 대상에서 빠져 있는 것도 확인했다.

## 다음 글

이제 날짜가 다른 ZIP이 두 개 이상 쌓이면 비교할 수 있다. 다음 글에서는 두 스냅샷을 비교해 맞팔하지 않는 계정, 새 팔로워, 나를 언팔로우한 계정을 찾는다.

[프로젝트 코드 보기](https://github.com/woohyeokk/instagram-analyzer)
