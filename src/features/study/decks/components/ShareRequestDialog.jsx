import { useState } from 'react';
import { Dialog } from '../../shared/components/Dialog.jsx';

// Pojavno okno, ki prejemnika vpraša, ali sprejme deljen komplet.
export function ShareRequestDialog({ request, onRespond }) {
  const [busy, setBusy] = useState(false);
  const senderName = request.fromEmail?.split('@')[0].split(/[._+-]/)[0];
  const sender = senderName
    ? `${senderName[0].toLocaleUpperCase('sl-SI')}${senderName.slice(1)}`
    : 'Nekdo';

  const respond = async (accept) => {
    if (busy) return;
    setBusy(true);
    try {
      await onRespond(request.id, accept, request);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={`${sender} želi deliti komplet s tabo`}
      description={`Komplet »${request.deckName}« bo dodan med tvoje komplete, ko sprejmeš povabilo.`}
      confirmLabel={busy ? 'Sprejemam …' : 'Sprejmi'}
      cancelLabel="Zavrni"
      dismissable={false}
      onConfirm={() => respond(true)}
      onCancel={() => respond(false)}
    />
  );
}
