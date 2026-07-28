# 📊 Self-Service BI Dashboard Builder

Excel 데이터를 기반으로 Dataset을 생성하고,
사용자가 직접 분석 화면을 구성할 수 있는 **Self-Service BI Platform**입니다.

데이터 업로드부터 Dataset Modeling, Visualization,
Dashboard 구성 및 사용자 인증까지 BI 분석 Workflow를 하나의 환경에서 제공합니다.

🚧 This project is under active development.

🔗 Demo  
- https://wemake.bar/


---

# 🖥 Preview


## Dashboard Builder

사용자가 생성한 Chart를 Drag & Drop 방식으로 배치하여
분석 Dashboard를 구성할 수 있습니다.


![Dashboard Preview](./docs/images/dashboard-preview.png)



---

# ✨ 주요 기능


## 📂 Dataset Builder

Excel 데이터를 분석 가능한 Dataset 구조로 변환하고 관리합니다.

- Excel File Upload
- Sheet 기반 Dataset 생성
- Column Metadata 기반 데이터 구조 정의
- 데이터 타입 및 컬럼 정보 관리
- Dataset Preview


### Preview

![Dataset Builder](./docs/images/dataset-builder.png)



---

## 📊 Chart Builder

Dataset 기반으로 분석용 Visualization을 생성합니다.

- Dimension / Measure 기반 Chart 생성
- Aggregation 설정

  - SUM
  - AVG
  - COUNT


- Chart별 상세 설정

  - X Axis
  - Y Axis
  - Category
  - Value


### Preview

![Chart Builder](./docs/images/chart-builder.png)



---

## 🖥 Dashboard Builder

사용자가 직접 분석 화면을 구성할 수 있는 Dashboard 환경을 제공합니다.

Features:

- Drag & Drop 기반 Layout 구성
- Widget 기반 Dashboard 생성
- Chart Component 배치
- Dashboard Configuration 관리



---

## 🔐 User Authentication

사용자 기반 서비스 운영을 위한 인증 기능을 구현했습니다.

Features:

- Supabase Authentication 기반 로그인
- 사용자 Session 관리
- 사용자별 Dashboard 관리 구조
- Protected Route 구성



---

# 🏗 Architecture

```
                 User

                  ↓

        Supabase Authentication

                  ↓

              React App

                  ↓

          API / Data Layer

                  ↓

       TypeORM + Database

                  ↓

          Dataset Storage

                  ↓

        Chart / Dashboard Engine
```



---

# 📐 Dataset Modeling


Excel 데이터를 단순 변환하는 방식이 아닌,
Metadata 기반 Dataset Model을 설계했습니다.


## Sheet → Dataset Mapping

- Excel Sheet 단위 Dataset 생성
- Dataset별 Column Metadata 관리
- 분석 가능한 데이터 구조 정의


## Column Metadata


첫 번째 Row는 Column Metadata로 사용합니다.


Example:


| id | name | age |
|---|---|---|
| 1 | Kim | 28 |
| 2 | Lee | 31 |


Data Structure:


```
Column Metadata

        ↓

Raw Data

        ↓

Dataset

        ↓

Visualization
```



---

# 🧩 Screen Configuration


## Authentication

- Login
- User Session Management
- Protected Route 구성



## Upload

Excel 데이터를 Dataset으로 생성합니다.

Features:

- Excel Upload
- Sheet Preview
- Dataset 생성



## Data Visualization

Dataset 기반 Dashboard를 구성합니다.

Features:

- Chart 생성
- Chart Configuration
- Dashboard Layout 구성



---

# 🛠 Tech Stack


## Frontend

- React 19
- TypeScript
- React Router v7
- Vite



## UI / Design System

- Tailwind CSS
- shadcn/ui
- Radix UI
- Material UI
- MUI X TreeView
- Lucide Icons



## Backend & Database

- TypeORM
- better-sqlite3
- Supabase



## Authentication

- Supabase Auth



## Data & Visualization

- Apache ECharts
- echarts-for-react
- xlsx



## Dashboard & Interaction

- flexlayout-react
- motion



## Form & Validation

- React Hook Form
- Zod



---

# 🔥 Technical Challenges


## 1. Metadata 기반 Dataset Architecture


### Problem

Excel 데이터는 자유도가 높아
일관된 분석 구조를 만들기 어렵습니다.


### Solution

Column Metadata 기반 Dataset Model을 설계하여

```
Excel

↓

Metadata Model

↓

Dataset

↓

Visualization
```

데이터 흐름을 명확하게 분리했습니다.



---

## 2. Dynamic Dashboard System


### Problem

사용자가 원하는 형태로 분석 화면을 구성할 수 있는
Flexible한 Layout 구조가 필요했습니다.


### Solution

- Widget 기반 Component Architecture
- Drag & Drop Layout 적용
- Dashboard Configuration 관리



---

## 3. 사용자 기반 서비스 구조


### Problem

개인 분석 도구가 아닌
사용자별 데이터와 Dashboard를 관리할 수 있는 구조가 필요했습니다.


### Solution

- Supabase Authentication 적용
- Session 기반 사용자 관리
- TypeORM Entity 기반 데이터 관리
- Database Layer 구성



---

# 🚀 Project Goal


BI 도구는 데이터 모델링과 분석 과정에서 높은 진입 장벽을 가지고 있습니다.


본 프로젝트는 사용자가 직접 데이터를 업로드하고,


```
Authentication

        ↓

Dataset Modeling

        ↓

Visualization

        ↓

Dashboard
```


까지 연결되는 Self-Service BI 환경 구축을 목표로 합니다.



---

# 📌 Future Plans


- 📤 Dataset / Dashboard Export 기능
- 💾 Dashboard Configuration 저장 및 불러오기
- 📊 추가 Visualization Component 개발

  - Heatmap
  - Stacked Chart
  - Custom Chart


- 🤖 AI 기반 Chart Recommendation
- 📈 Dashboard Sharing 기능
- 🔐 Role Based Access Control (RBAC)



---

# 👀 Summary


Excel 데이터를 Dataset으로 구조화하고,

Dimension / Measure 기반 Visualization과

사용자 기반 Dashboard Builder를 제공하는


**Web 기반 Self-Service BI Platform 프로젝트입니다.**
