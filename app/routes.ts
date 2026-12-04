import { type RouteConfig, index, layout, prefix, route } from "@react-router/dev/routes";

export default [
  // 랜딩 페이지 (로그인 없이 공개)
  index("features/marketing/pages/landing.tsx"),

  // 이용약관·개인정보처리방침 (공개)
  route("terms", "features/legal/pages/terms.tsx"),
  route("privacy", "features/legal/pages/privacy.tsx"),

  // 로그인·회원가입 (사이드바 없는 단독 화면)
  ...prefix("auth", [
    route("login",  "features/auth/pages/login.tsx"),
    route("signup", "features/auth/pages/signup.tsx"),
    route("logout", "features/auth/pages/logout.tsx"),
  ]),

  // 업로드 데이터 저장·삭제·불러오기 (화면 없는 API, 로그인 필요)
  ...prefix("api/datasets", [
    index("features/datasets/api/datasets.ts"),
    route(":id", "features/datasets/api/dataset-rows.ts"),
  ]),

  // 앱 화면 (로그인 필요, 사이드바 레이아웃)
  layout("features/app-shell/app-layout.tsx", [
    route("app", "features/home/pages/home.tsx"),

    ...prefix("fileupload", [
      index("features/fileupload/pages/file-upload.tsx"),
    ]),

    ...prefix("templates", [
      index("features/templates/pages/template-gallery.tsx"),
      route(":templateId", "features/templates/pages/template-mapping.tsx"),
    ]),

    ...prefix("visualization", [
      index("features/datavisualization/pages/visualization.tsx"),
    ]),
  ]),
] satisfies RouteConfig;
