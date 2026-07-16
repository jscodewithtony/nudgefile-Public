/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { useWorkspace } from "./WorkspaceContext";
import { useTranslation } from "react-i18next";
import { X, Heart, CreditCard, Shield, Cpu, Sparkles, Loader2, Check, AlertTriangle } from "lucide-react";
import { NudgefileIcon } from "./NudgefileLogo";

export default function UpgradeModal() {
  const { t } = useTranslation();
  const {
    upgradeModalOpen,
    setUpgradeModalOpen,
  } = useWorkspace();

  const [step, setStep] = useState<"gateway" | "razorpay_amount" | "polar">("gateway");
  const [selectedAmount, setSelectedAmount] = useState<number | "custom">(500);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "success" | "failed" | "cancelled">("idle");
  const [transactionId, setTransactionId] = useState<string>("");

  React.useEffect(() => {
    let unsubscribePayment: (() => void) | null = null;
    if (upgradeModalOpen) {
      setStep("gateway");
      setPaymentStatus("idle");
      setSelectedAmount(500);
      setCustomAmount("");
      setLoading(false);

      if ((window as any).electronAPI && (window as any).electronAPI.onPaymentSuccess) {
        unsubscribePayment = (window as any).electronAPI.onPaymentSuccess((data: any) => {
          setLoading(false);
          setTransactionId(data.transactionId || "pay_success");
          setPaymentStatus("success");
        });
      }
    }
    return () => {
      if ((window as any)._polarPollInterval) {
        clearInterval((window as any)._polarPollInterval);
        (window as any)._polarPollInterval = null;
      }
      if (unsubscribePayment) {
        unsubscribePayment();
      }
    };
  }, [upgradeModalOpen]);

  if (!upgradeModalOpen) return null;

  const getAmountInRupees = (): number => {
    if (selectedAmount === "custom") {
      const parsed = parseFloat(customAmount);
      return isNaN(parsed) || parsed <= 0 ? 0 : parsed;
    }
    return selectedAmount;
  };

  const handlePolarPayment = async () => {
    setLoading(true);
    setPaymentStatus("idle");

    try {
      const res = await (window as any).electronAPI.createPolarCheckout();

      if (res && res.error) {
        throw new Error(res.error);
      }

      if (res && res.url && res.id) {
        window.open(res.url, "_blank");

        const checkoutId = res.id;
        let pollCount = 0;
        const maxPolls = 120; // 120 * 2.5s = 300s (5 minutes)

        const pollInterval = setInterval(async () => {
          pollCount++;
          if (pollCount > maxPolls) {
            clearInterval(pollInterval);
            (window as any)._polarPollInterval = null;
            setLoading(false);
            setPaymentStatus("failed");
            console.error("Polar Checkout status verification timed out after 5 minutes.");
            return;
          }

          try {
            const statusRes = await (window as any).electronAPI.getPolarCheckoutStatus(checkoutId);
            if (statusRes && statusRes.status === "succeeded") {
              clearInterval(pollInterval);
              (window as any)._polarPollInterval = null;
              setTransactionId(checkoutId);
              setPaymentStatus("success");
              setLoading(false);
            } else if (statusRes && statusRes.error) {
              console.error("Error fetching checkout status:", statusRes.error);
            }
          } catch (pollErr) {
            console.error("Failed to fetch checkout status:", pollErr);
          }
        }, 2500);

        (window as any)._polarPollInterval = pollInterval;

      } else {
        throw new Error("No URL or ID returned from checkout creation.");
      }

    } catch (err: any) {
      setLoading(false);
      setPaymentStatus("failed");
      console.error("Polar Checkout Error:", err);
      alert(`Polar Checkout Error: ${err.message || err}`);
    }
  };


  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleRazorpayPayment = async () => {
    const amount = getAmountInRupees();
    if (amount <= 0) {
      alert("Please enter a valid donation amount.");
      return;
    }

    setLoading(true);
    setPaymentStatus("idle");

    const paymentLink = import.meta.env.VITE_RAZORPAY_PAYMENT_LINK;
    if (paymentLink && paymentLink.trim() !== "") {
      // Option A: Use Razorpay Payment Link
      let url = paymentLink;
      if (!/^https?:\/\//i.test(url)) {
        url = `https://${url}`;
      }
      const separator = url.includes("?") ? "&" : "?";
      url = `${url}${separator}amount=${amount}`;
      window.open(url, "_blank");

      if (!import.meta.env.DEV) {
        setLoading(true);
      } else {
        setTimeout(() => {
          setLoading(false);
          const simulateSuccess = window.confirm(
            `[DEV ONLY] Razorpay Checkout Redirected:\n\nWould you like to simulate a successful Razorpay payment? (OK for Success, Cancel to wait for deep-link)`
          );
          if (simulateSuccess) {
            setTransactionId(`pay_${Math.random().toString(36).substr(2, 9).toUpperCase()}`);
            setPaymentStatus("success");
          } else {
            setLoading(true);
          }
        }, 1500);
      }
      return;
    }

    // Option B: Use Embedded Razorpay API Key modal (Requires whitelisting http://localhost:3000 in Razorpay dashboard)
    const scriptLoaded = await loadRazorpayScript();

    if (!scriptLoaded) {
      // Script loading failed (e.g. offline mode). Trigger offline simulation portal.
      setTimeout(() => {
        setLoading(false);
        const simulateSuccess = window.confirm(
          `Offline/Simulated Checkout Mode:\n\nWould you like to simulate a successful payment of ₹${amount}? (OK for Success, Cancel for Error)`
        );
        if (simulateSuccess) {
          setTransactionId(`pay_mock_${Math.random().toString(36).substr(2, 9).toUpperCase()}`);
          setPaymentStatus("success");
        } else {
          setPaymentStatus("failed");
        }
      }, 1500);
      return;
    }

    // Script loaded successfully. Open native Razorpay checkout form.
    try {
      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID, // Loaded from env configuration
        amount: Math.round(amount * 100), // Amount in paise
        currency: "INR",
        name: "Nudgefile",
        description: "Support Development",
        image: "https://nudgefile.org/logo.png",
        handler: function (response: any) {
          setLoading(false);
          setTransactionId(response.razorpay_payment_id || "pay_dummy_id");
          setPaymentStatus("success");
        },
        prefill: {
          name: "",
          email: ""
        },
        theme: {
          color: "#3f6623" // matches the Nudgefile brand-green
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
            setPaymentStatus("cancelled");
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on("payment.failed", function (response: any) {
        setLoading(false);
        console.error("Razorpay Payment Failed:", response.error);
        setPaymentStatus("failed");
      });
      rzp.open();
    } catch (err) {
      setLoading(false);
      setPaymentStatus("failed");
      console.error("Razorpay Initialization Error:", err);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-surface border border-outline-variant/35 rounded-3xl shadow-2xl overflow-hidden relative flex flex-col md:flex-row animate-slide-in font-sans my-8">
        
        {/* Close Button */}
        <button
          onClick={() => setUpgradeModalOpen(false)}
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-surface-container-high/50 text-on-surface-variant hover:text-on-surface transition-all cursor-pointer z-20"
        >
          <X className="w-4 h-4" />
        </button>

        {/* LEFT SIDE: Brand & Value Prop */}
        <div className="md:w-[40%] bg-surface-container-low/60 p-6 md:p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-outline-variant/20 relative overflow-hidden">
          <div className="space-y-6">
            <div className="flex items-center gap-2.5">
              <NudgefileIcon className="w-8 h-8" />
              <span className="font-display font-bold text-sm tracking-tight text-on-surface">Nudgefile</span>
            </div>

            <div className="space-y-3">
              <h2 className="text-2xl font-display font-bold tracking-tight text-on-surface leading-tight">
                {t("sidebar.supportNudgefile", "Support Offline & Open AI.")}
              </h2>
              <p className="text-xs text-on-surface-variant/85 leading-relaxed font-sans">
                {t("settings.supportDevSub", "Nudgefile is built with a focus on absolute privacy, keeping all operations 100% offline using local Ollama models.")}
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-surface flex items-center justify-center border border-outline-variant/15 text-primary flex-shrink-0">
                  <Shield className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className="text-[10px] font-bold font-mono text-on-surface uppercase tracking-wider">{t("onboarding.slide0.point2Title", "Private & Secure")}</h4>
                  <p className="text-[9px] text-on-surface-variant/70 leading-normal">{t("onboarding.slide0.point2Desc", "Your files and images never leave your machine.")}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-surface flex items-center justify-center border border-outline-variant/15 text-primary flex-shrink-0">
                  <Cpu className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className="text-[10px] font-bold font-mono text-on-surface uppercase tracking-wider">{t("settings.workflowAuto", "No Subscriptions")}</h4>
                  <p className="text-[9px] text-on-surface-variant/70 leading-normal">{t("settings.workflowAutoSub", "All premium features are fully unlocked for everyone.")}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-surface flex items-center justify-center border border-outline-variant/15 text-primary flex-shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className="text-[10px] font-bold font-mono text-on-surface uppercase tracking-wider">{t("settings.supportDev", "Community Powered")}</h4>
                  <p className="text-[9px] text-on-surface-variant/70 leading-normal">{t("settings.supportDevSub", "Active development is funded solely by community support.")}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 md:pt-4">
            <div className="p-3.5 rounded-xl bg-surface border border-outline-variant/15 text-center md:text-left">
              <p className="text-[10px] text-on-surface-variant/75 font-mono font-bold leading-normal">
                {t("settings.routingHistory.cpuUtilized", "Thank you for helping keep software private, local, and open-source!")}
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE: Support/Donation */}
        <div className="md:w-[60%] p-6 md:p-8 flex flex-col justify-center bg-surface">
          {paymentStatus === "success" ? (
            <div className="flex flex-col items-center justify-center space-y-4 text-center py-6">
              <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <Check className="w-8 h-8 text-primary animate-scale-up" />
              </div>
              <h3 className="text-lg font-display font-bold text-on-surface">{t("settings.paymentSuccessTitle", "Thank You for Supporting Nudgefile!")}</h3>
              <p className="text-xs text-on-surface-variant/85 max-w-sm">
                {t("settings.paymentSuccessDesc", "Your contribution has been processed successfully. Your support helps keep this tool open and free.")}
              </p>
              <div className="p-3 bg-surface-container rounded-xl border border-outline-variant/15 text-[10px] font-mono text-on-surface-variant/70">
                Transaction ID: {transactionId}
              </div>
              <button
                onClick={() => {
                  setPaymentStatus("idle");
                  setUpgradeModalOpen(false);
                }}
                className="px-6 py-2 bg-primary hover:opacity-90 text-on-primary font-mono text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                {t("onboarding.finish", "Close")}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Status notifications */}
              {paymentStatus === "failed" && (
                <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-error text-[11px] font-mono flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-error" />
                  <span>{t("settings.accessRestricted", "Payment failed. Please try again or check your connection.")}</span>
                </div>
              )}
              {paymentStatus === "cancelled" && (
                <div className="p-3 bg-surface-container border border-outline-variant/35 rounded-xl text-on-surface-variant/80 text-[11px] font-mono flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-on-surface-variant/60" />
                  <span>{t("common.cancel", "Checkout cancelled.")}</span>
                </div>
              )}

              {step === "gateway" && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <h3 className="text-[10px] font-bold font-mono text-primary uppercase tracking-widest">
                      {t("sidebar.supportNudgefile", "Support Nudgefile")}
                    </h3>
                    <p className="text-xs text-on-surface-variant/80 leading-relaxed font-sans">
                      {t("settings.supportText", "NudgeFile is built to stay private, local, and accessible to everyone. Your support helps fund future updates, improvements, bug fixes, and long-term development.")}
                    </p>
                  </div>

                  <div className="flex flex-col gap-3">
                    <button
                      onClick={() => setStep("razorpay_amount")}
                      className="w-full flex items-center justify-between p-4.5 rounded-2xl border border-outline-variant/20 bg-surface-container-low hover:border-primary/30 hover:bg-surface-container-high/40 text-on-surface transition-all cursor-pointer shadow-xs text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                          <CreditCard className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold font-mono">{t("settings.donateRazorpay", "Razorpay")}</h4>
                          <p className="text-[10px] text-on-surface-variant/60 mt-0.5">{t("settings.routingHistory.cpuUtilized", "UPI, Cards, Netbanking (India)")}</p>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant/40">chevron_right</span>
                    </button>

                    <button
                      onClick={() => setStep("polar")}
                      className="w-full flex items-center justify-between p-4.5 rounded-2xl border border-outline-variant/20 bg-surface-container-low hover:border-primary/30 hover:bg-surface-container-high/40 text-on-surface transition-all cursor-pointer shadow-xs text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                          <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold font-mono">Polar Checkout</h4>
                          <p className="text-[10px] text-on-surface-variant/60 mt-0.5">Cards, Apple Pay, Google Pay (Global / India friendly)</p>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant/40">chevron_right</span>
                    </button>

                  </div>

                  <div className="pt-2">
                    <button
                      onClick={() => setUpgradeModalOpen(false)}
                      className="w-full py-2.5 rounded-xl border border-outline-variant/20 hover:bg-surface-container-high/40 text-on-surface-variant font-mono text-xs font-semibold transition-all cursor-pointer text-center"
                    >
                      {t("common.cancel", "Cancel")}
                    </button>
                  </div>
                </div>
              )}

              {step === "razorpay_amount" && (
                <div className="space-y-6">
                  <div className="space-y-1">
                    <h3 className="text-[10px] font-bold font-mono text-primary uppercase tracking-widest">
                      {t("settings.donateRazorpay", "Razorpay Checkout")}
                    </h3>
                    <p className="text-xs text-on-surface-variant/70 font-sans">
                      {t("settings.supportDevSub", "Choose your preferred contribution amount:")}
                    </p>
                  </div>

                  {/* Predefined Amounts */}
                  <div className="grid grid-cols-4 gap-2">
                    {[100, 500, 1000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setSelectedAmount(amt);
                          setPaymentStatus("idle");
                        }}
                        className={`py-3 rounded-xl border font-mono text-xs font-bold transition-all cursor-pointer ${
                          selectedAmount === amt
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-outline-variant/20 hover:border-outline-variant/50 bg-surface-container-low/40 hover:bg-surface-container-low/70 text-on-surface"
                        }`}
                      >
                        ₹{amt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAmount("custom");
                        setPaymentStatus("idle");
                      }}
                      className={`py-3 rounded-xl border font-mono text-xs font-bold transition-all cursor-pointer ${
                        selectedAmount === "custom"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-outline-variant/20 hover:border-outline-variant/50 bg-surface-container-low/40 hover:bg-surface-container-low/70 text-on-surface"
                      }`}
                    >
                      {t("settings.customAmount", "Custom Amount")}
                    </button>
                  </div>

                  {/* Custom Input */}
                  {selectedAmount === "custom" && (
                    <div className="flex gap-2 items-center bg-surface-container border border-outline-variant/30 rounded-xl px-3.5 py-1.5 animate-fade-in">
                      <span className="text-xs font-mono font-bold text-on-surface-variant/70">₹</span>
                      <input
                        type="number"
                        min="1"
                        value={customAmount}
                        onKeyDown={(e) => {
                          // Prevent invalid characters for positive integer amount
                          if (["-", "+", "e", "E", "."].includes(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          // Allow empty input so user can type/backspace, or ensure it is a positive integer
                          if (val === "" || (/^\d+$/.test(val) && parseInt(val, 10) > 0)) {
                            setCustomAmount(val);
                            setPaymentStatus("idle");
                          }
                        }}
                        placeholder={t("settings.enterCustomAmount", "Enter custom amount")}
                        className="flex-1 bg-transparent text-xs font-mono py-1 outline-none text-on-surface placeholder:text-on-surface-variant/40"
                      />
                    </div>
                  )}

                  {/* Actions */}
                  <div className="space-y-3 pt-2">
                    <button
                      onClick={handleRazorpayPayment}
                      disabled={loading || (selectedAmount === "custom" && (!customAmount || parseFloat(customAmount) <= 0))}
                      className="w-full flex items-center justify-center gap-2 py-3 text-xs font-mono font-bold rounded-xl bg-primary text-on-primary hover:opacity-90 disabled:opacity-40 transition-all cursor-pointer shadow-md shadow-primary/10 hover:shadow-primary/20"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{t("common.loading", "Connecting...")}</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{t("sidebar.donateSupport", "Support Future Updates")} ₹{getAmountInRupees()} {t("settings.withRazorpay", "with Razorpay")}</span>
                        </>
                      )}
                    </button>
                    
                    <div className="flex gap-2.5">
                      <button
                        onClick={() => setStep("gateway")}
                        className="flex-1 py-2 rounded-xl border border-outline-variant/20 hover:bg-surface-container-high/40 text-on-surface-variant font-mono text-xs font-semibold transition-all cursor-pointer text-center"
                      >
                        {t("onboarding.back", "Back")}
                      </button>
                      <button
                        onClick={() => setUpgradeModalOpen(false)}
                        className="flex-1 py-2 rounded-xl border border-outline-variant/20 hover:bg-surface-container-high/40 text-on-surface-variant font-mono text-xs font-semibold transition-all cursor-pointer text-center"
                      >
                        {t("common.cancel", "Cancel")}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {step === "polar" && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <h3 className="text-[10px] font-bold font-mono text-primary uppercase tracking-widest">
                      Polar Checkout
                    </h3>
                    <p className="text-xs text-on-surface-variant/80 leading-relaxed font-sans">
                      Polar Checkout is the easiest way to support Nudgefile from anywhere in the world. It supports global credit cards, Apple Pay, and Google Pay, with all international taxes and compliance fully handled.
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="space-y-3 pt-4">
                    <button
                      onClick={handlePolarPayment}
                      disabled={loading}
                      className="w-full flex items-center justify-center gap-2 py-3 text-xs font-mono font-bold rounded-xl bg-primary text-on-primary hover:opacity-90 disabled:opacity-40 transition-all cursor-pointer shadow-md shadow-primary/10 hover:shadow-primary/20"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{t("common.loading", "Connecting...")}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Continue with Polar</span>
                        </>
                      )}
                    </button>

                    <div className="flex gap-2.5">
                      <button
                        onClick={() => setStep("gateway")}
                        className="flex-1 py-2 rounded-xl border border-outline-variant/20 hover:bg-surface-container-high/40 text-on-surface-variant font-mono text-xs font-semibold transition-all cursor-pointer text-center"
                      >
                        {t("onboarding.back", "Back")}
                      </button>
                      <button
                        onClick={() => setUpgradeModalOpen(false)}
                        className="flex-1 py-2 rounded-xl border border-outline-variant/20 hover:bg-surface-container-high/40 text-on-surface-variant font-mono text-xs font-semibold transition-all cursor-pointer text-center"
                      >
                        {t("common.cancel", "Cancel")}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
