# 지도 데이터

`korea-sido-2026.json` — 대한민국 시도 경계 (2026-10-01 기준 16개 시도, GeoJSON, WGS84)

- 원자료: 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr) 행정동 경계, 공공누리 제1유형(출처표시)
- 가공: vuski/admdongkor (https://github.com/vuski/admdongkor) `ver20261001/HangJeongDong_ver20261001.geojson`, CC BY 4.0
- 이 저장소에서의 추가 가공 (mapshaper 0.6.102):
  `-dissolve sido copy-fields=sidonm -simplify 1.5% weighting=0.7 keep-shapes -filter-islands min-area=2km2 -clean -rename-fields code=sido,name=sidonm -o format=geojson precision=0.001`
  이후 섬 필터로 빠진 독도(동도·서도) 폴리곤을 원자료에서 다시 경상북도에 추가 (소수 넷째 자리)
- 속성: `code`(통계청 시도 코드), `name`(정식 시도 이름)

출처표시 의무: 지도 차트 아래에 `KOREA_MAP_ATTRIBUTION`(engine/charts/mapChart.ts)으로 표시합니다. 데이터를 바꾸면 문구도 함께 고치세요.

"본 데이터는 통계청 통계지리정보서비스(SGIS)에서 공공누리 제1유형으로 개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor), CC BY 4.0으로 배포됩니다."
