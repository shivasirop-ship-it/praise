import { useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, X } from 'lucide-react';
import { DqrUser } from '../../types';

interface ConnectAvatarProps {
  user?: Pick<DqrUser, 'fullName' | 'username' | 'photoUrl' | 'isOnline' | 'role'> | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnline?: boolean;
}

export function ConnectAvatar({
  user,
  size = 'md',
  showOnline = true,
}: ConnectAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'xs'
      ? 'h-7 w-7 text-[10px]'
      : size === 'sm'
        ? 'h-9 w-9 text-xs'
        : size === 'md'
          ? 'h-10 w-10 text-sm'
          : size === 'lg'
            ? 'h-12 w-12 text-base'
            : 'h-16 w-16 text-xl';

  const dotDims =
    size === 'xs' || size === 'sm'
      ? 'h-2.5 w-2.5'
      : size === 'xl'
        ? 'h-3.5 w-3.5'
        : 'h-3 w-3';

  const initials = (user?.fullName || user?.username || 'DQ')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className={`relative inline-flex shrink-0 ${dims}`}>
      {user?.photoUrl && !imgFailed ? (
        <img
          src={user.photoUrl}
          alt={user.fullName || 'Member avatar'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full rounded-full border border-blue-400/30 object-cover bg-[#0b172e]"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-full border border-blue-400/30 bg-gradient-to-br from-[#1b3668] to-[#0d1c38] font-semibold text-blue-100">
          {initials || 'DQ'}
        </div>
      )}
      {showOnline && (
        <span
          title={user?.isOnline ? 'Online' : 'Offline'}
          className={`absolute right-0 bottom-0 rounded-full border-2 border-[#0c1933] ${dotDims} ${
            user?.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
          }`}
        />
      )}
    </div>
  );
}

interface ImageLightboxProps {
  src: string | null;
  title?: string;
  onClose: () => void;
}

export function ConnectImageLightbox({
  src,
  title,
  onClose,
}: ImageLightboxProps) {
  const [zoom, setZoom] = useState(1);

  if (!src) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex flex-col bg-[#040914]/92 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between border-b border-slate-700/60 bg-[#0b162c]/90 px-4 py-3 sm:px-6"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">
            {title || 'Image Preview'}
          </p>
          <p className="font-mono text-[11px] tabular-nums text-slate-400">
            Zoom {Math.round(zoom * 100)}%
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            className="rounded-lg border border-slate-700 bg-[#11203d] p-2 text-slate-200 hover:border-blue-400/50 hover:text-white cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="rounded-lg border border-slate-700 bg-[#11203d] p-2 text-slate-200 hover:border-blue-400/50 hover:text-white cursor-pointer"
            title="Reset Zoom"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(1))))}
            className="rounded-lg border border-slate-700 bg-[#11203d] p-2 text-slate-200 hover:border-blue-400/50 hover:text-white cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-[#11203d] p-2 text-slate-200 hover:border-rose-400/50 hover:text-white cursor-pointer"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
      >
        <img
          src={src}
          alt={title || 'Zoomed image'}
          referrerPolicy="no-referrer"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          onClick={() => setZoom((z) => (z >= 2.5 ? 1 : Number((z + 0.5).toFixed(1))))}
          className="max-h-[80vh] max-w-full cursor-zoom-in rounded-xl border border-slate-700/60 object-contain shadow-2xl transition-transform duration-150"
        />
      </div>
    </div>
  );
}

export function AssignmentStatusLabel(status: string): {
  label: string;
  textClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'not_issued':
      return {
        label: 'Not yet issued',
        textClass: 'text-amber-300',
        dotClass: 'bg-amber-400',
      };
    case 'issued':
      return {
        label: 'Issued',
        textClass: 'text-blue-300',
        dotClass: 'bg-blue-400',
      };
    case 'in_progress':
      return {
        label: 'In progress',
        textClass: 'text-cyan-300',
        dotClass: 'bg-cyan-400',
      };
    case 'submitted':
      return {
        label: 'Submitted',
        textClass: 'text-emerald-300',
        dotClass: 'bg-emerald-400',
      };
    case 'reviewed':
      return {
        label: 'Reviewed',
        textClass: 'text-emerald-400',
        dotClass: 'bg-emerald-500',
      };
    default:
      return {
        label: status,
        textClass: 'text-slate-300',
        dotClass: 'bg-slate-400',
      };
  }
}
