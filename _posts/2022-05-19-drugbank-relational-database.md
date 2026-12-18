---
layout: single
title: "DrugBank XML을 관계형 데이터베이스로 변환하기"
categories: [projects]
permalink: /projects/drugbank-relational-database/
---

- **활동 기간** 2022.04.25–06.21
- **형태** 데이터베이스시스템 수업 · 개인 프로젝트
- **사용 기술** Python, ElementTree, pandas, MySQL, MySQL Workbench
- **데이터** [DrugBank](https://go.drugbank.com/) 약물 데이터베이스 XML. 이 글에는 테이블 구조와 ERD만 실었다.

DrugBank의 약물 정보를 XML에서 읽어 MySQL 테이블 다섯 개로 옮겼다. 설계하면서 가장 오래 들여다본 것은 한 행이 무엇을 뜻하는지였다. 약물 하나에 동의어가 여러 개이고, 논문 한 편이 여러 약물에 연결될 수 있기 때문이다.

## XML의 반복 구조를 행으로 풀기

Python으로 XML의 DrugBank 네임스페이스를 지정하고 약물 노드를 하나씩 읽었다. 동의어가 여러 개면 약물 ID는 그대로 두고 동의어마다 한 행을 만들었다. 제품은 제조·표시 업체, 제형, 함량, 투여 경로를 추출한 뒤 중복 행을 정리했다. 상호작용에는 기준 약물과 상대 약물을 구분해 각 ID와 설명을 담았다. 이렇게 만든 데이터를 테이블별 CSV로 저장해 MySQL로 가져왔다.

## 논문 번호가 문헌 테이블의 기본키가 될 수 없었던 이유

처음에는 문헌에 이미 붙어 있는 PubMed ID를 기본키로 쓰는 것이 자연스러워 보였다. 그런데 문헌 테이블에서 한 행이 뜻하는 것은 **논문 한 편과 약물 하나의 연결**이었다. 같은 논문이 두 약물에 연결되면 PubMed ID가 반복된다. 이를 중복 오류로 간주해 하나를 지우면 올바른 연결까지 사라진다.

최종 SQL에서 `articles.id`는 각 행을 구별하는 기본키이고, `articles.drugbank-id`는 `drugs`를 참조하는 외래키다. 동의어를 담은 `synonyms`도 별도 기본키와 약물 외래키를 둔다. 덕분에 이름이나 문헌이 추가되어도 약물 본체의 정보를 여러 행에 복사할 필요가 없다.

## 설계가 실제로 만들어졌는지 확인하기

{% include figure class="project-figure" image_path="/assets/images/projects/drugbank-erd.webp" alt="drugs를 중심으로 문헌·제품·동의어·상호작용 테이블이 연결된 ERD" caption="보고서에 수록한 MySQL Workbench ERD. 왼쪽 articles의 id는 문헌과 약물의 연결 한 건을 구별하고, drugbank-id는 가운데 drugs를 참조한다." %}

MySQL Workbench의 역공학 기능으로 실제 데이터베이스에서 ERD를 생성해 테이블과 관계를 확인하고, 다섯 테이블에 들어간 데이터도 조회했다. 이번 과제에서 검증한 범위는 자료가 의도한 단위로 나뉘고 연결됐는지까지다. 지금 다시 만든다면 ‘한 논문이 두 약물에 연결된 경우’를 작은 테스트 데이터로 남기고 싶다. 기본키를 왜 이렇게 정했는지 가장 짧게 보여 주는 사례이기 때문이다.
