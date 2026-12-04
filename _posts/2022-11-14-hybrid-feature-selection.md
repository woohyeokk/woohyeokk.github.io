---
layout: single
title: "Hybrid Feature Selection — 당뇨병 분류에 필요한 변수는 어떻게 고를까?"
categories: [seminar]
permalink: /seminar/hybrid-feature-selection/
---

2022년 11월 14일 연구실 세미나에서 Huilin Zheng과 공동 저자들의 *A Hybrid Feature Selection Approach for Applying to Patients with Diabetes Mellitus: KNHANES 2013-2015*를 발표했다. 건강검진과 설문에는 많은 변수가 있다. 이들을 모두 모델에 넣을 때보다, 분류에 도움이 되는 변수들을 골랐을 때 더 좋은 결과를 얻을 수 있을까?

## 먼저 데이터와 분류 대상을 정하기

연구진은 2013~2015년 국민건강영양조사(KNHANES) 자료를 사용했다. 만성질환 이력, 건강검진, 생활습관, 영양 섭취와 관련된 항목에서 결측값과 이상값을 처리하고, 당뇨병 여부를 확인할 수 있는 대상자를 남겼다. 논문에 따르면 결측값이 많거나 당뇨병 진단 정보가 없는 자료 등을 정리한 뒤에는 2,133명이 남았다. 연구진은 여기서 이상값을 제거하고, 두 집단의 불균형 문제를 줄이기 위해 무작위 추출을 적용했다. 최종 실험 표본은 **당뇨병군 76명과 비당뇨병군 152명, 총 228명**이다.

이 연구에서 모델이 맞히는 대상은 자료에 기록된 당뇨병 여부다. 입력 항목 중에는 공복혈당과 당화혈색소처럼 당뇨병 상태와 밀접한 검사값도 포함돼 있다. 결과를 읽을 때는 어떤 정보를 입력으로 사용했는지 함께 살펴봐야 한다.

## 정보 이득으로 줄이고, SVM으로 조합을 평가하기

첫 단계에서는 변수마다 **정보 이득(Information Gain)**을 계산한다. 어떤 변수의 값을 알고 나서 당뇨병 여부에 대한 불확실성이 얼마나 줄어드는지 보는 것이다. 정보 이득이 설정한 기준보다 작은 변수를 먼저 제거한다. 개별 변수의 점수로 후보를 걸러내는 필터 단계다.

두 번째는 **순차 후진 선택(SBS)**이다. 남은 변수 집합에서 한 번에 하나씩 변수를 빼 보고, 그 조합으로 학습한 SVM의 분류 성능을 평가한다. 변수 하나의 점수에 더해 실제로 함께 사용할 변수 조합의 성능까지 확인하는 래퍼 단계다.

<figure class="seminar-figure">
  <a href="{{ '/assets/images/seminar/hybrid-feature-selection/selection-flow.webp' | relative_url }}"><img src="{{ '/assets/images/seminar/hybrid-feature-selection/selection-flow.webp' | relative_url }}" width="443" height="820" alt="원래 변수에서 정보 이득을 계산해 낮은 변수를 제거하고, 순차 후진 선택과 SVM 평가를 반복해 최종 변수 집합을 고르는 흐름도." /></a>
  <figcaption>위쪽에서 후보를 먼저 줄인 뒤, 가운데 반복 구간에서 변수 조합을 바꿔 가며 SVM으로 평가한다. 발표자료에 포함된 <a href="https://www.researchgate.net/publication/330304117_A_Hybrid_Feature_Selection_Approach_for_Applying_to_Patients_with_Diabetes_Mellitus_KNHANES_2013-2015">Zheng 외, 그림 3</a>의 변수 선택 흐름도.</figcaption>
</figure>

## 열 개 변수를 고른 뒤의 결과

연구진은 정보 이득의 기준값을 바꾸어 실험하고, 래퍼 단계를 거쳐 최종적으로 **10개 변수**를 선택했다. 발표자료에는 당화혈색소, 공복혈당, 나이, 체중, 흡연·음주 관련 항목 등이 제시돼 있다. 분류 성능은 SVM과 10겹 교차검증으로 평가했다.

<figure class="seminar-figure">
  <a href="{{ '/assets/images/seminar/hybrid-feature-selection/accuracy.webp' | relative_url }}"><img src="{{ '/assets/images/seminar/hybrid-feature-selection/accuracy.webp' | relative_url }}" width="820" height="576" loading="lazy" alt="제안 방법, 변수 선택 없음, Gain Ratio, Pearson Correlation, ReliefF의 분류 정확도 비교. 제안 방법의 막대가 가장 높다." /></a>
  <figcaption>세로축은 분류 정확도이며 0.87부터 시작한다. 막대 높이의 차이를 볼 때 축 범위도 함께 읽어야 한다. 발표자료에 포함된 <a href="https://www.researchgate.net/publication/330304117_A_Hybrid_Feature_Selection_Approach_for_Applying_to_Patients_with_Diabetes_Mellitus_KNHANES_2013-2015">Zheng 외, 그림 4</a>.</figcaption>
</figure>

그림에서는 제안 방법이 변수 선택을 하지 않은 경우와 Gain Ratio, Pearson Correlation, ReliefF를 적용한 경우보다 높은 정확도를 보였다. 필터로 탐색할 후보를 줄이고, 래퍼로 변수 조합을 평가한 결과다. 다만 비교에 사용한 변수 수는 같지 않았다. 제안 방법은 필터 단계에서 고른 33개를 래퍼 단계에서 10개로 줄였고, Gain Ratio, Pearson Correlation, ReliefF를 적용한 비교 방법은 각각 33개 변수를 사용했다.

## 논문의 의의

이 연구는 건강 설문과 검진 항목을 고를 때 **변수 하나의 정보량과 여러 변수를 함께 썼을 때의 분류 성능을 차례로 평가**했다. 정보 이득으로 후보 수를 먼저 줄여 SVM이 비교할 조합을 좁혔고, 최종 10개 변수로 이 표본에서 전체 변수를 사용했을 때보다 높은 정확도를 얻었다. 이 결과가 뒷받침하는 것은 조사 당시의 당뇨병 여부를 분류하는 데 변수 선택이 도움이 됐다는 점이다.

다음으로 확인해 볼 점은 선택된 변수 조합이 다른 표본에서도 유지되는지다. 228명의 실험 결과를 새로운 집단에 적용하려면 별도 자료에서도 성능을 평가해야 한다. 또 교차검증을 재현할 때는 변수 선택과 기준값 조정이 각 학습 폴드 안에서 이루어지는지 확인해야 평가 자료의 정보가 선택 과정에 섞이는 일을 막을 수 있다.

[원 논문 정보 · A Hybrid Feature Selection Approach for Applying to Patients with Diabetes Mellitus: KNHANES 2013-2015 (NICS 2018)](https://www.researchgate.net/publication/330304117_A_Hybrid_Feature_Selection_Approach_for_Applying_to_Patients_with_Diabetes_Mellitus_KNHANES_2013-2015)
