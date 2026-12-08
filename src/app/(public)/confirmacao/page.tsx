import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarCheck, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { fetchApi } from '@/lib/api';
import { getFriendlyErrorMessage } from '@/lib/errors';

type ConfirmationResult = 'confirmed' | 'declined' | null;

/**
 * Destino do link de "encaixe" (horário que ficou livre e foi oferecido ao cliente):
 * `/confirmacao/{token}` → `POST /api/Agenda/Cliente-Confirma-Agenda/{token}` com `true` ou `false`.
 */
export default function ConfirmacaoAgendamentoPage() {
  const { token = '' } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [result, setResult] = useState<ConfirmationResult>(null);
  const [pending, setPending] = useState<'confirm' | 'decline' | null>(null);
  const [error, setError] = useState('');

  const answer = async (confirmar: boolean) => {
    setPending(confirmar ? 'confirm' : 'decline');
    setError('');
    try {
      await fetchApi(`/api/Agenda/Cliente-Confirma-Agenda/${encodeURIComponent(token)}`, {
        method: 'POST',
        body: JSON.stringify(confirmar),
        skipToast: true,
      });
      setResult(confirmar ? 'confirmed' : 'declined');
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Não foi possível responder a este convite. O link pode ter expirado.'));
    } finally {
      setPending(null);
    }
  };

  if (result) {
    const confirmed = result === 'confirmed';
    return (
      <div className="flex min-h-[calc(100vh-160px)] items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <div
              className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
                confirmed ? 'bg-green-100 dark:bg-green-950/40' : 'bg-muted'
              }`}
            >
              {confirmed ? (
                <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
              ) : (
                <XCircle className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
            <CardTitle className="text-2xl font-bold text-foreground">
              {confirmed ? 'Horário confirmado!' : 'Convite recusado'}
            </CardTitle>
            <CardDescription className="text-base mt-2 text-muted-foreground">
              {confirmed
                ? 'Pronto, o horário é seu. Você encontra ele em "Meus agendamentos".'
                : 'Tudo bem, o horário foi liberado para outra pessoa.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => navigate(confirmed ? '/app/agendamentos' : '/')}>
              {confirmed ? 'Ver meus agendamentos' : 'Voltar ao início'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-160px)] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <CalendarCheck className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold text-foreground">Um horário ficou livre</CardTitle>
          <CardDescription className="text-base mt-2 text-muted-foreground">
            O estabelecimento separou este horário para você, conforme a mensagem que você recebeu. Quer ficar com ele?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <Button className="w-full" disabled={pending !== null || !token} onClick={() => void answer(true)}>
            {pending === 'confirm' ? 'Confirmando...' : 'Sim, quero o horário'}
          </Button>
          <Button
            variant="outline"
            className="w-full"
            disabled={pending !== null || !token}
            onClick={() => void answer(false)}
          >
            {pending === 'decline' ? 'Recusando...' : 'Não, obrigado'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
