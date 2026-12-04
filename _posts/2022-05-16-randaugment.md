---
layout: single
title: "RandAugment — 데이터 증강을 두 가지 설정으로 정할 수 있을까?"
categories: [seminar]
permalink: /seminar/randaugment/
---

2022년 5월 16일 연구실 세미나에서 Ekin D. Cubuk과 공동 저자들의 RandAugment 논문을 발표했다. [Cutout]({{ '/seminar/cutout/' | relative_url }})에서는 사진의 일부를 **얼마나 크게 가릴지**가 중요했다. 회전, 이동, 밝기 조절까지 함께 쓴다면 결정할 것이 더 많아진다. 어떤 변형을 어떤 순서로, 얼마나 강하게 적용해야 할까?

## 사진 한 장에 적용할 두 가지 설정

RandAugment에서는 **N**으로 한 사진에 연속으로 적용할 변형의 개수를, **M**으로 변형의 공통 강도를 정한다. 그런 다음 사진마다 회전, 이동, 기울이기 등 14개 후보에서 같은 확률로 N번 뽑아 순서대로 적용한다. M은 공통 눈금이다. 같은 M을 쓰더라도 회전에서는 각도, 이동에서는 이동 거리처럼 연산에 맞게 해석한다.

발표에 사용한 아래 사진은 N이 2인 경우다. 한 행을 왼쪽에서 오른쪽으로 보면 건물 사진에 가로 기울이기(ShearX), 자동 대비 조정(AutoContrast)이 차례로 적용된다. 가운데 열만 위에서 아래로 읽으면 **연산의 종류를 그대로 두고 강도만 바꾼 효과**가 보인다.

<figure class="seminar-figure">
  <a href="{{ '/assets/images/seminar/randaugment/transform-example.png' | relative_url }}"><img src="{{ '/assets/images/seminar/randaugment/transform-example.png' | relative_url }}" width="545" height="454" alt="같은 건물 사진에 가로 기울이기와 자동 대비를 적용한 세 행. 강도 9, 17, 28 순으로 건물 윤곽이 더 크게 기울어진다." /></a>
  <figcaption>세 행 모두 원본 사진과 변형 순서는 같다. 강도가 높은 맨 아래 행에서는 건물의 윤곽이 크게 기울고 사진 가장자리에 빈 공간이 드러난다. <a href="https://arxiv.org/pdf/1909.13719#page=3">Cubuk 외, 그림 1</a></figcaption>
</figure>

## 작은 모델에서 찾은 강도를 그대로 써도 될까?

좋은 증강 조합을 찾는 데 학습을 여러 번 반복해야 한다면, 작은 모델이나 일부 데이터에서 먼저 조합을 고르는 편이 저렴하다. 문제는 그때 고른 강도가 실제로 학습할 모델에도 잘 맞느냐다. 저자들은 CIFAR-10에서 모델의 폭과 학습 데이터 수를 바꾸면서 검증 정확도가 가장 높은 강도를 찾았다.

<figure class="seminar-figure">
  <a href="{{ '/assets/images/seminar/randaugment/magnitude.png' | relative_url }}"><img src="{{ '/assets/images/seminar/randaugment/magnitude.png' | relative_url }}" width="684" height="522" loading="lazy" alt="CIFAR-10 실험 그래프 네 개. 모델의 폭과 학습 데이터 수에 따라 검증 정확도가 가장 높은 증강 강도가 달라진다." /></a>
  <figcaption>위쪽 그래프의 네모는 각 조건에서 검증 정확도가 가장 높았던 지점이다. 아래쪽만 보면 모델의 폭이 넓어지거나 학습 데이터가 많아질수록 선택된 강도가 대체로 높아지는 흐름을 읽을 수 있다. <a href="https://arxiv.org/pdf/1909.13719#page=5">Cubuk 외, 그림 3</a></figcaption>
</figure>

그래서 RandAugment는 별도 과제에서 복잡한 증강 정책을 미리 찾는 단계를 생략한다. 대신 실제로 쓸 모델과 데이터에서 N과 M의 후보를 몇 가지 비교해 선택한다. 학습할 때마다 변형 조합은 다양하게 나오면서도, 실험자가 조정할 설정은 두 개로 줄어든다.

## ImageNet에서는 어느 정도 차이가 났을까?

원 논문 표 3에서 같은 ResNet-50으로 비교하면, ImageNet Top-1 정확도는 기본 학습에서 **76.3%**, RandAugment를 적용했을 때 **77.6%**였다. 가장 높은 점수를 준 클래스가 정답인 비율이 1.3%포인트 올랐다. 별도로 증강 정책을 탐색한 AutoAugment도 같은 표에서 77.6%를 기록했다.

<figure class="seminar-figure">
  <a href="{{ '/assets/images/seminar/randaugment/table-3.png' | relative_url }}"><img src="{{ '/assets/images/seminar/randaugment/table-3.png' | relative_url }}" width="1201" height="241" loading="lazy" alt="원 논문 표 3. ResNet-50 행의 각 칸은 Top-1 / Top-5 정확도다. AA는 AutoAugment, RA는 RandAugment다." /></a>
  <figcaption><a href="https://arxiv.org/pdf/1909.13719#page=7">원 논문 표 3</a>. ResNet-50 행의 각 칸은 Top-1 / Top-5 정확도다. AA는 AutoAugment, RA는 RandAugment다.</figcaption>
</figure>

## 논문의 의의

RandAugment는 작은 대리 과제에서 변형 조합을 미리 탐색하던 문제를, 실제 학습 과제에서 변형의 개수와 강도를 고르는 문제로 단순화했다. 이 변화가 중요한 이유는 모델의 크기와 데이터 양에 따라 잘 맞는 강도가 달라졌기 때문이다. 저자들은 후보 변형을 같은 확률로 뽑는 간단한 절차로도 여러 이미지 분류 과제에서 기존 자동 증강 기법에 견줄 성능을 얻었다.

[원 논문 · RandAugment: Practical Automated Data Augmentation with a Reduced Search Space (2020)](https://arxiv.org/abs/1909.13719)
