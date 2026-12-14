---
layout: single
title: "개 사진으로 120개 품종 분류하기_계획"
categories: [projects]
permalink: /projects/dog-breed-proposal/
series: dog-breed
series_part: 1
series_label: "계획"
---

- **활동 기간** 2023년 1학기 · 제안서 일정 4.26–6.19
- **형태** 기계학습 수업 · 프로젝트 제안
- **사용 기술** Stanford Dogs, 합성곱 신경망(CNN) 구조 비교

기계학습 프로젝트에서는 Stanford Dogs 사진 한 장을 보고 120개 개 품종 중 하나를 고르는 분류기를 만들기로 했다. 제안 단계에서 살펴본 것은 개의 위치를 알려 주는 주석과, 털이나 귀 모양 같은 시각 특징을 뒤쪽 층까지 전달하는 세 모델의 차이였다.

## 사진 20,580장에서 무엇을 볼 것인가

Stanford Dogs에는 사진 20,580장과 품종 라벨이 있다. 풀밭에서 찍은 사진과 실내에서 찍은 사진처럼, 같은 품종이라도 배경과 구도는 달라질 수 있다. 이 데이터에는 개의 위치를 둘러싼 경계상자 주석도 있다. 최종 실험에서는 이 주석 덕분에 모델에 어느 영역을 보여 줄지 직접 정할 수 있었다.

## 세 후보의 차이는 앞에서 본 특징을 넘기는 방식

제안서를 쓰면서 VGGNet, ResNet, DenseNet을 살펴봤다. VGGNet은 합성곱 층을 차례로 쌓는다. ResNet은 앞의 입력을 뒤쪽 출력에 더할 수 있는 지름길을 둔다. DenseNet은 한 블록 안에서 앞선 층의 특징 맵을 뒤쪽 층의 입력에 이어 붙인다. 가령 앞쪽에서 잡힌 털의 경계 같은 정보가 뒤쪽 계산에 어떤 경로로 남는지가 다르다.

{% include figure class="project-figure" image_path="/assets/images/projects/dogs-dense-block.webp" alt="DenseNet에서 앞선 각 층의 특징이 다음 층의 입력으로 이어지는 연결 구조" caption="제안서에 인용한 DenseNet의 밀집 블록. 화살표를 따라가면 앞쪽 층의 출력이 여러 뒤쪽 층의 입력으로 쓰이는 것을 볼 수 있다. 원 그림은 Huang 외, *Densely Connected Convolutional Networks*, Fig. 1." %}

이 단계에서 정한 순서는 데이터 분석, 모델 제작, 평가와 수정, 발표 준비였다. 세 후보의 우열을 보여 주는 실험값은 아직 없었다. 실제 발표에서는 후보를 조정해 DenseNet121, MobileNet, EfficientNetB0를 비교했고, 같은 DenseNet에서 학습 설정 하나를 바꾼 결과도 따로 남겼다.

[최종 실험의 전처리와 모델별 결과 보기](/projects/dog-breed-results/)
