// ─────────────────────────────────────────────────────────
// Invite Share Modal
// Shown after creating / resending an invitation. Reports whether the SMS
// went out automatically and always offers manual ways to send the link.
// ─────────────────────────────────────────────────────────
import { useState } from 'react';
import { CheckCircle2, AlertTriangle, MessageSquare, Copy, Check, Share2 } from 'lucide-react';
import Modal from '../common/Modal';
import RoleBadge from '../common/RoleBadge';
import { buildInviteLink, buildInviteMessage, buildSmsHref } from '../../lib/inviteService';
import toast from 'react-hot-toast';

export default function InviteShareModal({ invite, smsResult, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!invite) return null;

  const link = buildInviteLink(invite.id);
  const message = buildInviteMessage(invite);
  const canNativeShare = typeof navigator !== 'undefined' && !!navigator.share;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      toast.success('Invitation message copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy. Select the link and copy it manually.');
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: 'Campus Connect invitation', text: message, url: link });
    } catch {
      // user dismissed the share sheet
    }
  }

  return (
    <Modal open onClose={onClose} title="Invitation ready">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 p-3 bg-gray-50 rounded-lg">
          <div className="min-w-0">
            <p className="font-medium text-sm text-gray-900 truncate">{invite.name || invite.phone}</p>
            {invite.name && <p className="text-xs text-gray-500">{invite.phone}</p>}
          </div>
          <RoleBadge role={invite.role} />
        </div>

        {smsResult?.sent ? (
          <div className="flex items-start gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg p-3">
            <CheckCircle2 size={18} className="flex-shrink-0 mt-0.5" />
            <p>SMS sent to {invite.phone}. They'll join your network once they open the link.</p>
          </div>
        ) : (
          <div className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-lg p-3">
            <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
            <p>
              {smsResult?.reason || 'SMS was not sent automatically.'} Send the invitation yourself
              using one of the options below.
            </p>
          </div>
        )}

        <div>
          <p className="text-xs font-medium text-gray-500 mb-1">Message</p>
          <p className="text-sm text-gray-700 bg-gray-50 border border-gray-100 rounded-lg p-3 break-words select-all">
            {message}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <a href={buildSmsHref(invite)} className="btn-primary flex items-center justify-center gap-2 text-sm">
            <MessageSquare size={16} />
            Open SMS app
          </a>
          <button type="button" onClick={copyLink} className="btn-secondary flex items-center justify-center gap-2 text-sm">
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied' : 'Copy message'}
          </button>
          {canNativeShare && (
            <button type="button" onClick={nativeShare} className="btn-secondary flex items-center justify-center gap-2 text-sm">
              <Share2 size={16} />
              Share…
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
