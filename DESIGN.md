---
name: 야장 길잡이
description: 도면 위에 놓인 확인서 — 가게 자리의 조례상 바깥 영업 시간 규칙을 지도와 한 장짜리 서류로 보여 준다.
colors:
  paper: "#f4f2ec"
  paper-2: "#ebe8df"
  ink: "#1c1d1f"
  ink-2: "#4a4945"
  ink-3: "#6e6b63"
  rule: "#b9b4a8"
  seal: "#c8341e"
  road: "#2753b8"
  field-white: "#ffffff"
  status-limit23: "#e4572e"
  status-limit22: "#a4161a"
  status-free: "#2a9d8f"
  status-disc: "#f3a712"
  status-plan: "#9b5de5"
  status-none: "#5b84b1"
  status-unknown: "#8d99ae"
  ord-auto: "#f2a99a"
  ord-disc: "#f6d38a"
  ord-plan: "#d2b6f2"
  ord-none: "#ebe8e1"
  zone-general-residential: "#f2e3a0"
  zone-exclusive-residential: "#e8c48a"
  zone-semi-residential: "#f0cfa6"
  zone-commercial: "#f0c2cc"
  zone-industrial: "#d6cbe6"
  zone-green: "#cfe2c4"
  zone-mixed: "#ddd8e4"
  owner-gu: "#2f6fdb"
  owner-city: "#7b4fd6"
  owner-state: "#1d9bb2"
  owner-private: "#f1e3c8"
  owner-joint: "#e8d3a8"
  owner-corporate: "#c9b79c"
  map-ground: "#e6e3da"
  map-road: "#fbfaf6"
  map-water: "#b7d3e6"
  map-parcel-line: "#3a3833"
typography:
  display:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "40px"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.04em"
    fontFeature: "normal"
  headline:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 900
    lineHeight: 1.3
    letterSpacing: "-0.03em"
    fontFeature: "normal"
  brand:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 900
    letterSpacing: "-0.03em"
    fontFeature: "normal"
  title:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.02em"
    fontFeature: "normal"
  section:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "\"tnum\" 1"
  table:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "\"tnum\" 1"
  label:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.45
  fine:
    fontFamily: "Pretendard, Apple SD Gothic Neo, Malgun Gothic, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  none: "0px"
  dot: "50%"
spacing:
  frame: "10px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  inset: "22px"
  inset-phone: "12px"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
  button-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "9px 16px"
  tab-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
  tab-off:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
  input:
    backgroundColor: "{colors.field-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "8px 10px"
  search-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "13px 12px 13px 42px"
  sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "20px 22px 24px"
    width: "420px"
  table-head-cell:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    padding: "7px 10px"
  seal:
    textColor: "{colors.seal}"
    rounded: "{rounded.dot}"
    size: "84px"
  notice:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.seal}"
    rounded: "{rounded.none}"
    padding: "6px 10px"
---

# Design System: 야장 길잡이

## Overview

**Creative North Star: "도면 위의 확인서"**

화면 전체가 지적도 같은 도면이고, 그 위에 구청 서류 한 장이 놓여 있다. 떠 있는 둥근 카드와 그림자 대신, 종이색 바탕 위에 먹색 선을 그어 칸을 나눈다. 모든 판정은 서류처럼 읽힌다: 위에 판정 한 줄, 큰 가게 이름, 근거 한 줄, 그 아래 괘선 표.

밀도는 높되 칸이 분명하다. 정보는 표의 칸으로 나뉘고, 칸 사이는 여백보다 선으로 구분한다. 강조는 한 군데만 — 인주 주홍으로 찍은 판정 줄과 기울어진 원형 도장. 나머지 색은 모두 지도(가게 점·용도지역·땅 소유)가 쓴다. 지도가 먼저 말하고, 서류는 그것을 받아 적는다.

**Key Characteristics:**
- 종이색 바탕, 먹색 괘선, 모서리 둥글기 0
- 그림자 없음 — 깊이는 테두리 굵기(1px / 1.5px / 2px)로만
- 강조색은 인주 주홍 하나, 판정 줄·도장·주의 문구에만
- 도면 틀: 안쪽 얇은 테두리 + 네 모서리 십자 맞춤표
- Pretendard 한 서체, 숫자는 고정폭

## Colors

종이와 먹, 그리고 인주 한 점. 채도 있는 색은 전부 지도의 의미 색으로 쓴다.

### Primary
- **인주 주홍** (`seal`): 판정이 「금지」일 때의 판정 줄, 원형 도장, 주의 문구(`확인 필요` 테두리 상자), 지도 출처 바꿈 알림, 키보드 초점 테두리. 한 화면에 한두 곳만 나온다.

### Secondary
- **도로 파랑** (`road`): 선택한 가게와 맞닿은 도로 필지 — 지도의 점선 테두리(2.5px, 연한 12% 채움)와 범례·표의 점선 열쇠 표시. 「도로 = 구청 점용 허가」를 뜻하는 기능색이라 다른 곳에 쓰지 않는다.

### Neutral
- **도면 종이** (`paper`): 모든 바탕 — 머리띠, 제목칸, 확인서, 범례, 버튼 기본 바탕. 브라우저 테마색도 같다.
- **누른 종이** (`paper-2`): 표의 머리 칸, 목록 줄에 마우스를 올렸을 때, 인용 상자.
- **먹** (`ink`): 본문 글자, 모든 괘선과 테두리, 선택된 탭·버튼의 채움, 선택한 가게 땅의 굵은 윤곽(4px).
- **옅은 먹** (`ink-2`): 근거 줄, 머리 줄, 「조례상」이 아닌 상태의 먹색 도장.
- **흐린 먹** (`ink-3`): 보조 설명, 입력 안내 글, 끝낸 체크 항목, 범례의 「펼치기/접기」.
- **연필 괘선** (`rule`): 칸 안쪽의 약한 구분선, 표 줄 사이, 스크롤바, 링크 밑줄.
- **입력 흰색** (`field-white`): 입력칸·체크박스 안쪽, 지도 점의 흰 테두리 고리.

### 판정 색 (가게 점)
가게 점 7색(`status-*`)은 판정 상태를 뜻하고 값의 원본은 `src/lib/seoul.ts` 하나다. 지도 점, 검색 결과, 범례, 확인서 판정 줄 앞 점이 모두 이 표에서 색을 가져온다. 밤 시간 금지는 붉은 계열(23시 = 주황빛 빨강, 22시 = 짙은 빨강), 제한 없음은 청록, 재량형은 노랑, 예고는 보라, 조례 없음은 회청, 확인 필요는 회색.

### 바탕 색 (지도)
- 구별 조례 유형(`ord-*`): 멀리서 볼 때 구 전체를 옅게 칠한다(불투명 0.7, 가까이 가면 사라짐).
- 용도지역(`zone-*`)과 땅 소유(`owner-*`): 가까이 갔을 때 필지를 칠하는 두 가지 바탕. 「바탕 색」 전환으로 바꾼다. 공공 소유(구·시·국가)는 진한 색, 사유지는 종이에 가까운 연한 색.
- 지도 바닥(`map-ground`), 도로(`map-road`), 물(`map-water`), 필지선(`map-parcel-line`)은 자체 공공 지도에서만 쓴다.

### Named Rules
**인주는 한 번 찍는다.** `seal` 은 판정 줄·도장·주의 상자에만 쓴다. 버튼·탭·링크·제목을 주홍으로 칠하지 않는다.

**판정 색은 한 곳에서.** 가게 점 색은 `src/lib/seoul.ts` 에서만 정하고, 화면 어디서도 다른 값을 새로 적지 않는다. 같은 판정은 지도·범례·확인서에서 같은 색이다.

## Typography

**Display Font:** Pretendard (자체 호스팅, OFL — 대체: Apple SD Gothic Neo, Malgun Gothic, system-ui)
**Body Font:** Pretendard (같은 서체)

**Character:** 서체는 하나, 굵기(400·600·700·800·900)로만 위계를 만든다. 큰 글자는 900으로 아주 굵고 자간을 좁혀 서류 제목처럼 꽉 차게, 본문은 400으로 차분하게.

### Hierarchy
- **Display** (900, 40px → 휴대폰 32px, 행간 1.1): 확인서의 가게 이름. 한 화면에 하나.
- **Headline** (900, 26px → 휴대폰 22px): 비교 화면 제목(「21m 사이, 규칙이 다릅니다」). 비교 칸 안 가게 이름은 같은 굵기 20px(휴대폰 17px).
- **Brand** (900, 22px, 휴대폰 23px): 머리띠의 「야장 길잡이」.
- **Title** (700, 18px → 휴대폰 16px): 판정 줄. 금지일 때만 주홍.
- **Section** (800, 17px): 확인서 안 소제목(「바깥 자리 준비: 확인할 항목」).
- **Body** (400, 15px, 행간 1.55): 기본 글. 근거 줄은 14px `ink-2`.
- **Table** (14px): 확인서 표. 머리 칸은 700.
- **Label** (600, 13px): 바탕지도 전환, 바탕 색 전환, 알림, 지도 말풍선.
- **Fine** (12.5px): 범례, 체크 항목 보조 설명, 맨 아래 안내문.

### Named Rules
**숫자는 줄을 맞춘다.** 본문과 표는 고정폭 숫자(`tnum`)를 켠다. 단, 큰 글자(브랜드·가게 이름·판정 줄·비교 제목·버튼)는 고정폭을 끈다 — 「21C」처럼 숫자와 글자 사이가 벌어지기 때문.

**한국어는 낱말째 줄바꿈.** 본문 전체 `word-break: keep-all`, 제목은 `text-wrap: balance`.

## Layout

메인 화면은 머리띠(높이 56px, 휴대폰 50px, 아래 2px 먹선) 아래를 지도가 꽉 채운다. 지도 위의 서류들은 도면 틀 안쪽에 22px 띄워 놓인다: 왼쪽 위 제목칸(380px — 검색, 3칸 보기 탭, 바탕 색 전환), 오른쪽 위 바탕지도 전환, 오른쪽 확인서(420px, 위아래 끝까지), 왼쪽 아래 범례(340px, 접힘).

- **도면 틀:** 가장자리에서 10px 안쪽에 먹 35% 얇은 선, 네 모서리에 18px 십자 맞춤표.
- **중간 폭(641~1100px):** 확인서 380px, 제목칸 340px.
- **휴대폰(640px 이하):** 도면 틀과 맞춤표는 없앤다. 제목칸은 화면 폭 전체로 붙고 아래 2px 선만 남긴다. 확인서는 아래에서 올라오는 시트(최대 높이 55%, 위 2px 선)가 된다. 가게를 고르면 범례와 바탕 색 전환은 숨긴다. 바탕지도 전환은 오른쪽 아래 12px.
- **다른 화면(구청·설정):** 가운데 최대 960px, 좌우 16px. 두 칸 배치는 640px 이하에서 한 칸.
- **간격 리듬:** 4 · 8 · 12 · 16 · 22px. 서류 안쪽 여백은 20~24px, 표 칸은 7~10px.

## Elevation & Depth

그림자를 쓰지 않는다. 지도 위에 떠 있는 모든 것(제목칸·확인서·범례·전환 버튼·지도 기본 단추·말풍선)은 종이색 바탕에 먹 테두리를 두르는 것으로 지도와 분리된다. 위계는 테두리 굵기로 나타낸다: 큰 서류(제목칸·확인서·머리띠 아래) 2px, 작은 부품·표 바깥 1.5px, 칸 안 구분 1px. 지도 라이브러리의 기본 그림자와 둥근 모서리도 덮어써서 없앴다.

예외 두 가지는 그림자가 아니라 고리다: 판정 점 둘레의 흰 고리 + 먹 35% 고리(바탕색 위에서 점이 보이게), 도장 안쪽의 이중 테두리.

### Named Rules
**선이 그림자를 대신한다.** 떠 있는 판은 `box-shadow` 대신 1.5~2px 먹 테두리로 구분한다. 흐린 그림자를 더하지 않는다.

## Shapes

모서리는 모두 직각(0px)이다. 버튼, 입력칸, 탭, 표, 서류, 말풍선, 지도 단추까지 예외가 없다. 둥근 것은 두 가지뿐이고 둘 다 실물을 흉내 낸다: 판정 점(원 — 지도 위 가게 위치)과 도장(원 — 인주로 찍은 관인). 도장은 -14도 기울어져 있다.

괘선 종류는 세 가지: 실선 먹(칸·테두리), 실선 연필(약한 구분), 점선 파랑(도로). 선택한 가게 땅은 굵은 먹 윤곽, 맞닿은 도로는 파랑 점선 — 같은 표시가 지도, 범례, 확인서 표에 그대로 나온다.

## Components

### Buttons
- **Shape:** 직각(0px), 1.5px 먹 테두리.
- **기본:** 종이 바탕, 먹 글자, 700. 확인서 안 행동 버튼은 15px, 9px 16px.
- **Hover:** 먹으로 채우고 글자는 종이색으로 뒤집힌다(0.15초, 끝이 부드럽게 멈추는 곡선).
- **Focus:** 주홍 2px 테두리, 2px 띄움.
- **Disabled:** 40% 흐리게, 뒤집힘 없음.
- **닫기:** 34px 정사각, 1.5px 먹 테두리, 그린 X(선 2px).

### 보기 탭·전환 묶음
- **Style:** 칸을 1~1.5px 먹선으로 나눈 한 줄. 선택된 칸만 먹 채움 + 종이색 글자.
- **역할 탭:** 3칸(사장님·손님·구청), 16px 700. **바탕 색·바탕지도 전환:** 13px 600의 작은 묶음.

### 확인서 (Signature)
도면 위 서류 한 장. 순서가 정해져 있다: 머리 줄(소재 정보, 아래 1px 먹선) → 판정 줄(판정 색 점 + 문장, 금지면 주홍) → 가게 이름(Display) → 근거 줄 → 행동 버튼 → 괘선 표 → 확인할 항목 체크표 → 맨 아래 안내문(연필 괘선 위, Fine).
- **Background:** 종이. **Border:** 2px 먹. **Padding:** 20px 22px 24px.
- **표:** 바깥 1.5px, 칸 1px 먹. 머리 칸 92px, 누른 종이 바탕.
- **체크표:** 직각 18px 체크박스(흰 안쪽, 1.5px 먹). 체크하면 먹 채움 + 종이색 꺾쇠, 항목 이름은 흐린 먹 취소선.

### 도장
84px 원(휴대폰 70px), 3px 테두리 + 안쪽 이중 고리, -14도, 투명도 0.9. 조례상 금지면 주홍, 그 밖은 옅은 먹. 나타날 때 1.35배에서 눌러 찍히듯 줄어든다(0.42초). 움직임 줄이기 설정이면 바로 나타난다. 손님 보기에서는 찍지 않는다.

### Inputs / Fields
- **Style:** 직각, 1.5px 먹 테두리, 흰 안쪽, 8px 10px.
- **검색칸:** 제목칸 안에서 테두리 없이 아래 1.5px 선만, 16px 글자, 왼쪽에 그린 돋보기(선 2px).
- **Focus:** 주홍 2px 테두리(검색칸은 안쪽으로).
- **검색 결과:** 1.5px 먹 테두리 목록, 줄마다 판정 색 점 + 굵은 가게 이름 + 흐린 주소.

### Navigation
머리띠: 종이 바탕, 아래 2px 먹선. 메뉴는 14px 600, 항목 사이 연필 괘선, 마우스를 올리면 누른 종이. 휴대폰에서는 「메뉴」 글자 버튼(1.5px 먹 테두리)이 펼침 목록을 연다 — 열리면 먹 채움.

### 범례
왼쪽 아래 접이식 판(1.5px 먹, 12.5px). 묶음 제목은 700, 묶음 사이 연필 괘선. 판정은 둥근 점, 바탕은 네모 칸(1px 옅은 먹 테두리), 선택 표시는 먹 실선 상자와 파랑 점선 상자.

### 주의 상자
1px(지도 위 알림은 1.5px) 주홍 테두리, 주홍 글자, 종이 바탕, 13px. 「확인 필요」 같은 단서를 숨기지 않고 보이는 곳에 둘 때만 쓴다.

## Do's and Don'ts

### Do:
- **Do** 지도 위에 놓는 판은 종이 바탕 + 먹 테두리(큰 판 2px, 작은 판 1.5px) + 직각으로 만든다.
- **Do** 선택 상태는 먹 채움 + 종이색 글자로 뒤집어 보여 준다.
- **Do** 가게 점 색은 `src/lib/seoul.ts` 의 판정 표에서만 가져온다.
- **Do** 근거·출처·기준일은 판정 바로 아래 근거 줄이나 표 칸에 둔다.
- **Do** 본문·표 숫자는 고정폭, 큰 글자는 고정폭을 끈다.
- **Do** 도장 애니메이션처럼 움직임을 넣으면 움직임 줄이기 설정에서 끈다.

### Don't:
- **Don't** 모서리를 둥글게 하지 않는다 — 둥근 것은 판정 점과 도장뿐이다.
- **Don't** 떠 있는 판에 흐린 그림자를 넣지 않는다.
- **Don't** 인주 주홍을 버튼·링크·장식에 쓰지 않는다.
- **Don't** 판정 색을 화면마다 새로 적거나 비슷한 다른 값으로 바꾸지 않는다.
- **Don't** 두 번째 서체를 들이지 않는다.
