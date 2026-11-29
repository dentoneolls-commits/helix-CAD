import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallModalProps {
  open: boolean;
  onClose: () => void;
  isIOS: boolean;
  canNativePrompt: boolean;
  onTriggerNativeInstall: () => Promise<void>;
}

const InstallGuideModal: React.FC<InstallModalProps> = ({
  open,
  onClose,
  isIOS,
  canNativePrompt,
  onTriggerNativeInstall,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-modal-title"
    >
      <div className="w-full max-w-sm rounded-lg border border-zinc-700 bg-[#18181b] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-cyan-400" />
            <h2
              id="pwa-install-modal-title"
              className="font-display text-sm font-semibold text-zinc-100"
            >
              {isIOS ? 'Install Helix CAD on iPhone / iPad' : 'Install Helix CAD App'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install guide"
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs text-zinc-300">
          {isIOS ? (
            <>
              <div className="flex items-start gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-mono text-[11px] font-bold text-cyan-300">
                  1
                </span>
                <p className="leading-relaxed">
                  Tap{' '}
                  <Share className="mx-0.5 inline h-3.5 w-3.5 text-cyan-400" />{' '}
                  <strong className="text-zinc-100">Share</strong> in the Safari toolbar.
                </p>
              </div>
              <div className="flex items-start gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-mono text-[11px] font-bold text-cyan-300">
                  2
                </span>
                <p className="leading-relaxed">
                  Tap{' '}
                  <PlusSquare className="mx-0.5 inline h-3.5 w-3.5 text-cyan-400" />{' '}
                  <strong className="text-zinc-100">Add to Home Screen</strong> to launch Helix CAD
                  full-screen without browser bars.
                </p>
              </div>
            </>
          ) : (
            <>
              <p className="leading-relaxed text-zinc-300">
                Launch <strong className="text-zinc-100">Helix CAD</strong> from your home screen or
                desktop in full-screen standalone mode with offline auto-save.
              </p>
              {canNativePrompt ? (
                <button
                  type="button"
                  onClick={onTriggerNativeInstall}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Install Now</span>
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-start gap-2.5 rounded-md border border-zinc-800 bg-zinc-900/70 p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-mono text-[11px] font-bold text-cyan-300">
                      1
                    </span>
                    <span className="text-[11px] leading-relaxed">
                      Click the <strong className="text-zinc-100">Install App</strong> icon in your
                      browser address bar or menu.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-md border border-zinc-800 bg-zinc-900/70 p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-mono text-[11px] font-bold text-cyan-300">
                      2
                    </span>
                    <span className="text-[11px] leading-relaxed">
                      Select <strong className="text-zinc-100">Install Helix CAD</strong> to launch
                      without browser bars.
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded border border-zinc-700 bg-zinc-900 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { canNativePrompt, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (canNativePrompt) {
      const outcome = await promptInstall();
      if (outcome !== 'unavailable') return;
    }
    setModalOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Install Helix CAD full-screen standalone app"
        className="flex items-center gap-1.5 rounded bg-cyan-500 px-3 py-1 text-[11px] font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Get App</span>
      </button>

      <InstallGuideModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        isIOS={isIOS}
        canNativePrompt={canNativePrompt}
        onTriggerNativeInstall={async () => {
          await promptInstall();
          setModalOpen(false);
        }}
      />
    </>
  );
};
