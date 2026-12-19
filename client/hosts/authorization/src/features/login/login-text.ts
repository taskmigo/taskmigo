import { defaultLocale, matchLocale, type Locale } from "@taskmigo/foundation/locale";
import { englishLabels, type UiLabels } from "@taskmigo/ui/Labels";

export interface LoginText {
  title: string;
  tagline: string;
  eyebrow: string;
  intro: string;
  footer: string;
  brand: string;
  vision: string;
  visionLine: string;
  credentials: UiLabels["credentials"];
}

const en: LoginText = {
  title: "Sign in",
  tagline: "Work, made clear.",
  eyebrow: "Workspace access",
  intro: "Enter your credentials to continue to your workspace.",
  footer: "Taskmigo · Workspace access",
  brand: "Taskmigo brand",
  vision: "Our vision",
  visionLine: "Bring clarity to complexity.",
  credentials: englishLabels.credentials,
};

export const loginText: Readonly<Record<Locale, LoginText>> = {
  en,
  vi: {
    title: "Đăng nhập",
    tagline: "Công việc rõ ràng hơn.",
    eyebrow: "Truy cập không gian làm việc",
    intro: "Nhập thông tin đăng nhập để tiếp tục vào không gian làm việc của bạn.",
    footer: "Taskmigo · Truy cập không gian làm việc",
    brand: "Thương hiệu Taskmigo",
    vision: "Tầm nhìn của chúng tôi",
    visionLine: "Mang lại sự rõ ràng cho những điều phức tạp.",
    credentials: {
      username: "Tên đăng nhập",
      usernamePlaceholder: "Tên đăng nhập của bạn",
      password: "Mật khẩu",
      passwordPlaceholder: "Mật khẩu của bạn",
      signIn: "Đăng nhập",
      failed: "Không thể đăng nhập. Hãy kiểm tra tên đăng nhập và mật khẩu rồi thử lại.",
    },
  },
  ja: {
    title: "サインイン",
    tagline: "仕事を、わかりやすく。",
    eyebrow: "ワークスペースへのアクセス",
    intro: "認証情報を入力して、ワークスペースに進んでください。",
    footer: "Taskmigo · ワークスペースへのアクセス",
    brand: "Taskmigo ブランド",
    vision: "私たちのビジョン",
    visionLine: "複雑さに、明快さを。",
    credentials: {
      username: "ユーザー名",
      usernamePlaceholder: "ユーザー名を入力",
      password: "パスワード",
      passwordPlaceholder: "パスワードを入力",
      signIn: "サインイン",
      failed: "サインインできません。ユーザー名とパスワードを確認して、もう一度お試しください。",
    },
  },
};

/// The first supported language of the browser's preferred languages.
export function pickLoginLocale(languages: readonly string[]): Locale {
  return languages.map((tag) => matchLocale(tag)).find((locale) => locale !== undefined) ?? defaultLocale;
}
