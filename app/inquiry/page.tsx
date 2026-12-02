"use client";

import { useState, useEffect, useRef } from "react";
import PageHeader from "@/components/PageHeader";

// TODO: replace with the real company inbox. The old site shipped this
// placeholder, so the form cannot reach anyone until it is changed.
const INQUIRY_EMAIL = "info@sato-sangyo.example.com";

const subjects = [
  "アイテムの調査・手配",
  "製品について",
  "在庫について",
  "お見積もりについて",
  "サービスについて",
  "その他",
];

const inputBase =
  "w-full h-12 px-4 bg-white border text-ink placeholder:text-muted/60 outline-none transition-colors focus:border-ai focus:ring-1 focus:ring-ai";

export default function InquiryPage() {
  const initialFilled = useRef(false);

  const [formData, setFormData] = useState({
    company: "",
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });

  // Read URL params on mount to auto-fill the form (AI chat, model pages).
  useEffect(() => {
    if (initialFilled.current) return;
    const params = new URLSearchParams(window.location.search);
    const fields = ["company", "name", "email", "phone", "subject", "message"];
    let hasData = false;
    const filled: Record<string, string> = {};

    for (const field of fields) {
      const value = params.get(field);
      if (value) {
        filled[field] = value;
        hasData = true;
      }
    }

    // Links from a model page pass ?model=CODE.
    const model = params.get("model");
    if (model) {
      filled.subject ??= "在庫について";
      filled.message ??= `型番：${model}\n\n在庫と納期を確認したいです。`;
      hasData = true;
    }

    if (hasData) {
      initialFilled.current = true;
      setFormData((prev) => ({ ...prev, ...filled }));
    }
  }, []);

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (errors[e.target.name] || ((e.target.name === "email" || e.target.name === "phone") && errors.contact)) {
      setErrors({});
    }
  };

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!formData.email.trim() && !formData.phone.trim()) {
      errs.contact = "メールアドレスまたは電話番号のいずれかを入力してください";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const mailtoSubject = encodeURIComponent(`【お問い合わせ】${formData.subject}`);
    const mailtoBody = encodeURIComponent(
      `会社名: ${formData.company}
氏名: ${formData.name}
メールアドレス: ${formData.email}
電話番号: ${formData.phone}
【お問い合わせ内容】
${formData.message}`
    );

    window.location.href = `mailto:${INQUIRY_EMAIL}?subject=${mailtoSubject}&body=${mailtoBody}`;
  };

  const contactError = errors.contact;

  return (
    <>
      <PageHeader
        title="アイテムのご依頼・お問い合わせ"
        crumbs={[{ label: "お問い合わせ" }]}
        lead="製品名、型番、写真など、わかる範囲で構いません。探している部品のこと、在庫やお見積もりのこと、お気軽にご連絡ください。"
      />

      <section className="py-16 md:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 lg:gap-16">
          {/* Contact info */}
          <aside className="lg:col-span-4 lg:order-2">
            <div className="lg:sticky lg:top-28 space-y-10">
              <div>
                <h2 className="text-lg font-bold text-ink pb-4 border-b-2 border-ink">お電話・FAX</h2>
                <dl>
                  <div className="py-5 border-b border-line">
                    <dt className="text-sm text-muted">お電話</dt>
                    <dd className="mt-1">
                      <a href="tel:0896-23-2031" className="link-draw font-num text-3xl font-semibold tracking-wide text-ai">
                        0896-23-2031
                      </a>
                      <span className="block text-sm text-muted mt-1">平日 9:00〜17:00</span>
                    </dd>
                  </div>
                  <div className="py-5 border-b border-line">
                    <dt className="text-sm text-muted">FAX</dt>
                    <dd className="mt-1">
                      <span className="font-num text-2xl font-semibold tracking-wide text-ink">0896-24-1065</span>
                      <span className="block text-sm text-muted mt-1">24時間受付</span>
                    </dd>
                  </div>
                </dl>
              </div>

              <div>
                <h2 className="text-lg font-bold text-ink pb-4 border-b-2 border-ink">ご注意</h2>
                <ul className="mt-4 space-y-3 text-sm text-muted leading-relaxed">
                  <li>お問い合わせ内容によっては、回答にお時間をいただく場合がございます。</li>
                  <li>土日祝日・休業日のお問い合わせは、翌営業日以降の回答となります。</li>
                  <li>いただいた個人情報は、お問い合わせ対応以外の目的では使用いたしません。</li>
                </ul>
              </div>
            </div>
          </aside>

          {/* Form */}
          <div className="lg:col-span-8 lg:order-1">
            <h2 className="text-2xl md:text-3xl font-bold text-ink">メールでのお問い合わせ</h2>
            <p className="mt-3 text-muted text-sm leading-relaxed">
              送信すると、入力内容が入ったメールがお使いのメールソフトで開きます。
              写真はそのメールに添付してお送りください。
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-10 grid sm:grid-cols-2 gap-x-6 gap-y-7">
              <Field label="会社名" htmlFor="company">
                <input
                  type="text"
                  id="company"
                  name="company"
                  autoComplete="organization"
                  value={formData.company}
                  onChange={handleChange}
                  className={`${inputBase} border-line`}
                  placeholder="株式会社○○"
                />
              </Field>

              <Field label="お名前" htmlFor="name">
                <input
                  type="text"
                  id="name"
                  name="name"
                  autoComplete="name"
                  value={formData.name}
                  onChange={handleChange}
                  className={`${inputBase} border-line`}
                  placeholder="山田 太郎"
                />
              </Field>

              <Field label="メールアドレス" note="電話番号とどちらか必須" htmlFor="email">
                <input
                  type="email"
                  id="email"
                  name="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  aria-invalid={!!contactError}
                  aria-describedby={contactError ? "contact-error" : undefined}
                  className={`${inputBase} ${contactError ? "border-kohaku bg-kohaku/5" : "border-line"}`}
                  placeholder="info@example.com"
                />
              </Field>

              <Field label="電話番号" note="メールアドレスとどちらか必須" htmlFor="phone">
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  aria-invalid={!!contactError}
                  aria-describedby={contactError ? "contact-error" : undefined}
                  className={`${inputBase} ${contactError ? "border-kohaku bg-kohaku/5" : "border-line"}`}
                  placeholder="00-0000-0000"
                />
              </Field>

              {contactError && (
                <p id="contact-error" role="alert" className="sm:col-span-2 -mt-4 text-sm font-medium text-kohaku">
                  {contactError}
                </p>
              )}

              <Field label="お問い合わせ項目" htmlFor="subject" wide>
                <div className="relative">
                  <select
                    id="subject"
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    className={`${inputBase} border-line appearance-none pr-10`}
                  >
                    <option value="">選択してください</option>
                    {subjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <svg className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
                  </svg>
                </div>
              </Field>

              <Field label="お問い合わせ内容" htmlFor="message" wide>
                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  rows={7}
                  className={`${inputBase} h-auto py-3 border-line resize-y leading-relaxed`}
                  placeholder={"例：型番 ○○○ のベアリングを探しています。\n数量、希望納期など"}
                />
              </Field>

              <div className="sm:col-span-2 pt-2">
                <button
                  type="submit"
                  className="btn-step inline-flex w-full sm:w-auto items-center justify-center gap-3 h-14 px-10 bg-kohaku text-white font-bold hover:bg-kohaku-dark"
                >
                  メールソフトで送信する
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}

function Field({
  label,
  note,
  htmlFor,
  wide,
  children,
}: {
  label: string;
  note?: string;
  htmlFor: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={htmlFor} className="flex flex-wrap items-baseline gap-x-2 mb-2 text-sm font-bold text-ink">
        {label}
        {note && <span className="text-xs font-normal text-muted">（{note}）</span>}
      </label>
      {children}
    </div>
  );
}
