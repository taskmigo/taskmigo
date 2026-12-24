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
  change: {
    title: string;
    intro: string;
    temporary: string;
    password: string;
    confirm: string;
    policy: string;
    submit: string;
    failed: string;
    success: string;
    back: string;
  };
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
  change: {
    title: "Change password",
    intro: "Your temporary password must be replaced before you can sign in.",
    temporary: "Temporary password",
    password: "New password",
    confirm: "Confirm new password",
    policy: "At least 15 characters and at most 72 UTF-8 bytes. Choose a different password.",
    submit: "Change password",
    failed: "Unable to change password. Check your credentials and choose a new password that meets the requirements.",
    success: "Password changed. Sign in with your new password.",
    back: "Return to sign in",
  },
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
    change: {
      title: "Đổi mật khẩu",
      intro: "Bạn cần thay mật khẩu tạm thời trước khi đăng nhập.",
      temporary: "Mật khẩu tạm thời",
      password: "Mật khẩu mới",
      confirm: "Xác nhận mật khẩu mới",
      policy: "Tối thiểu 15 ký tự và tối đa 72 byte UTF-8. Chọn mật khẩu khác.",
      submit: "Đổi mật khẩu",
      failed: "Không thể đổi mật khẩu. Kiểm tra thông tin đăng nhập và chọn mật khẩu mới đáp ứng yêu cầu.",
      success: "Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.",
      back: "Quay lại đăng nhập",
    },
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
    change: {
      title: "パスワードを変更",
      intro: "サインインする前に一時パスワードを変更してください。",
      temporary: "一時パスワード",
      password: "新しいパスワード",
      confirm: "新しいパスワードの確認",
      policy: "15文字以上、UTF-8で72バイト以下の異なるパスワードを選択してください。",
      submit: "パスワードを変更",
      failed: "変更できませんでした。認証情報とパスワードの要件を確認してください。",
      success: "パスワードを変更しました。新しいパスワードでサインインしてください。",
      back: "サインインに戻る",
    },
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
