/**
 * "For protocols" view (`#protocols`).
 *
 * Commercial pitch for the protocol that funds a campaign: value proposition,
 * illustrative pricing with a fee calculator, and the launch steps. Every
 * number shown here is illustrative and labelled as such in the copy.
 */
import { useMemo, useState } from "react";
import { type Lang, translator, type MessageKey } from "./i18n";

type Strings = ReturnType<typeof translator>;

/** Value propositions, kept as i18n keys so both languages stay in sync. */
const FEATURES: { title: MessageKey; text: MessageKey }[] = [
  { title: "pro.feature1.title", text: "pro.feature1.text" },
  { title: "pro.feature2.title", text: "pro.feature2.text" },
  { title: "pro.feature3.title", text: "pro.feature3.text" },
];

/**
 * Protocol-facing page. The 2% fee in the calculator is illustrative pricing
 * for the business pitch, not a value read from the contracts.
 */
export default function Protocols({
  lang,
  onBack,
}: {
  lang: Lang;
  onBack: () => void;
}) {
  const t: Strings = useMemo(() => translator(lang), [lang]);
  const [budget, setBudget] = useState("100000");
  const value = Number(budget.replace(/[^0-9.]/g, "")) || 0;
  const fee = value * 0.02;

  const money = (amount: number) =>
    amount.toLocaleString(lang === "es" ? "es-AR" : "en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });

  return (
    <div className="pro">
      <section className="hero pro-hero">
        <p className="eyebrow">
          <span className="live-dot" aria-hidden="true" /> {t("pro.eyebrow")}
        </p>
        <h2 className="hero-title">{t("pro.title")}</h2>
        <p className="hero-sub">{t("pro.sub")}</p>
        <div className="row hero-actions">
          <a
            className="button"
            href="mailto:alexeyfernandezsuarez@gmail.com?subject=Tracci%C3%B3n%20pilot"
          >
            {t("pro.cta")}
          </a>
          <button className="secondary" onClick={onBack}>
            {t("pro.seeLive")}
          </button>
        </div>
      </section>

      <section>
        <h2>{t("pro.why")}</h2>
        <div className="pro-grid">
          {FEATURES.map((item) => (
            <div key={item.title} className="pro-card">
              <h3>{t(item.title)}</h3>
              <p>{t(item.text)}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>{t("pro.pricing")}</h2>
        <div className="pro-grid">
          <div className="pro-price">
            <span className="pro-price-label">{t("pro.fee.label")}</span>
            <strong>{t("pro.fee.value")}</strong>
            <p>{t("pro.fee.note")}</p>
          </div>
          <div className="pro-price">
            <span className="pro-price-label">{t("pro.saas.label")}</span>
            <strong>{t("pro.saas.value")}</strong>
            <p>{t("pro.saas.note")}</p>
          </div>
        </div>

        <div className="calc">
          <label htmlFor="pro-budget">{t("pro.calc.label")}</label>
          <input
            id="pro-budget"
            inputMode="numeric"
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
          />
          <p>
            {t("pro.calc.fee")} <strong>{money(fee)}</strong>
          </p>
        </div>
        <p className="note">{t("pro.pricing.note")}</p>
      </section>

      <section>
        <h2>{t("pro.launch")}</h2>
        <p className="note">
          <a href="#create">{t("pro.create")}</a>
        </p>
        <ol className="pro-steps">
          <li>
            <strong>{t("pro.step1.title")}</strong>
            <p>{t("pro.step1.text")}</p>
            <pre>{`just -f off-chain/Justfile campaign "create \\
  --reward-policy <policy> --reward-name TIDE \\
  --reward-per-user 100 --budget 10000 \\
  --lock-policy <policy> --lock-name LOCK --lock-amount 50 \\
  --end-minutes 1440 --vest-end-minutes 1500"`}</pre>
          </li>
          <li>
            <strong>{t("pro.step2.title")}</strong>
            <p>{t("pro.step2.text")}</p>
          </li>
          <li>
            <strong>{t("pro.step3.title")}</strong>
            <p>{t("pro.step3.text")}</p>
          </li>
        </ol>
        <p className="note">{t("pro.launch.note")}</p>
      </section>

      <section className="pro-cta">
        <h2>{t("pro.pilot")}</h2>
        <p>{t("pro.pilot.text")}</p>
        <div className="row">
          <a
            className="button"
            href="mailto:alexeyfernandezsuarez@gmail.com?subject=Tracci%C3%B3n%20pilot"
          >
            {t("pro.cta")}
          </a>
          <a
            className="button secondary"
            href="https://github.com/AlexeyFernandezSuarez/bondedcode"
            target="_blank"
            rel="noreferrer"
          >
            {t("pro.repo")}
          </a>
        </div>
      </section>
    </div>
  );
}
