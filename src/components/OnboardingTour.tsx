import { useState } from "preact/hooks";
import type { Strings } from "../i18n";
import { Logo } from "./Logo";

interface OnboardingTourProps {
  t: Strings;
  initialName: string;
  onSaveName: (name: string) => void;
  onComplete: () => void;
}

export function OnboardingTour({
  t,
  initialName,
  onSaveName,
  onComplete,
}: OnboardingTourProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [nameInput, setNameInput] = useState(initialName);

  const handleNextFromName = () => {
    if (nameInput.trim()) {
      onSaveName(nameInput);
    }
    setStep(1);
  };

  return (
    <div
      class="player-backdrop tour-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.tourWelcomeTitle}
    >
      <div class="tour-card">
        <div class="tour-dots" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} class={`tour-dot ${step === i ? "active" : ""}`} />
          ))}
        </div>

        {step === 0 && (
          <div class="tour-step">
            <div class="tour-logo-wrap">
              <Logo size="lg" label={t.appName} />
            </div>
            <h2 class="tour-title">{t.tourWelcomeTitle}</h2>
            <p class="tour-subtitle">{t.tourWelcomeSubtitle}</p>

            <div class="form-field">
              <label class="field-label" for="tour-name-input">
                {t.profileNameLabel}
              </label>
              <input
                id="tour-name-input"
                type="text"
                class="text-input"
                value={nameInput}
                onInput={(e) => setNameInput(e.currentTarget.value)}
                placeholder={t.profileNamePlaceholder}
                autocomplete="given-name"
              />
              <span class="field-hint">{t.profileNameOptional}</span>
            </div>

            <div class="tour-actions">
              <button
                type="button"
                class="secondary-btn"
                onClick={() => setStep(1)}
              >
                {t.tourSkip}
              </button>
              <button
                type="button"
                class="primary-btn"
                onClick={handleNextFromName}
              >
                {t.tourNext}
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div class="tour-step">
            <h2 class="tour-title">{t.tourFeaturesTitle}</h2>
            <ul class="tour-list">
              <li>{t.tourFeature1}</li>
              <li>{t.tourFeature2}</li>
              <li>{t.tourFeature3}</li>
              <li>{t.tourFeature4}</li>
            </ul>

            <div class="tour-actions">
              <button
                type="button"
                class="secondary-btn"
                onClick={() => setStep(0)}
              >
                {t.tourBack}
              </button>
              <button
                type="button"
                class="primary-btn"
                onClick={() => setStep(2)}
              >
                {t.tourNext}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div class="tour-step">
            <h2 class="tour-title">{t.tourInstallTitle}</h2>
            <div class="tour-install-box">
              <p>{t.tourInstallAndroid}</p>
              <p>{t.tourInstallIphone}</p>
            </div>

            <div class="tour-actions">
              <button
                type="button"
                class="secondary-btn"
                onClick={() => setStep(1)}
              >
                {t.tourBack}
              </button>
              <button
                type="button"
                class="primary-btn"
                onClick={onComplete}
              >
                {t.tourFinish}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
