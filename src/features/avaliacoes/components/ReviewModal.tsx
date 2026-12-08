import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { fetchApi } from '@/lib/api';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { queryKeys } from '@/lib/queryKeys';
import { useToast } from '@/contexts/ToastContext';

const COMMENT_MAX_LENGTH = 500;
const NOTE_LABELS = ['Muito ruim', 'Ruim', 'Regular', 'Bom', 'Excelente'];

export interface ReviewTarget {
  agendamentoId: number;
  servicoNome: string;
  comercioNome?: string;
}

interface ReviewModalProps {
  target: ReviewTarget | null;
  userId: string | undefined;
  onClose: () => void;
}

/**
 * Avaliação de um atendimento: `POST /api/Avaliacoes`. A API só aceita atendimento finalizado
 * (ou confirmado cujo horário já passou) e uma avaliação por agendamento.
 */
export function ReviewModal({ target, userId, onClose }: ReviewModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [nota, setNota] = useState(0);
  const [hoverNota, setHoverNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (target) {
      setNota(0);
      setHoverNota(0);
      setComentario('');
      setError('');
    }
  }, [target]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    if (nota < 1) {
      setError('Escolha de 1 a 5 estrelas.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      await fetchApi('/api/Avaliacoes', {
        method: 'POST',
        body: { agendamentoId: target.agendamentoId, nota, comentario: comentario.trim() || null },
        skipToast: true,
      });
      if (userId) {
        void queryClient.invalidateQueries({ queryKey: ['cliente', 'historico', userId] });
        void queryClient.invalidateQueries({ queryKey: queryKeys.clienteAvaliacoes(userId) });
      }
      toast.success('Obrigado pela avaliação!');
      onClose();
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Não foi possível enviar a avaliação.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const shownNota = hoverNota || nota;

  return (
    <Modal isOpen={Boolean(target)} onClose={onClose} title="Avaliar atendimento" size="sm">
      {target && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <p className="font-semibold text-foreground">{target.servicoNome}</p>
            {target.comercioNome && <p className="text-sm text-muted-foreground">{target.comercioNome}</p>}
          </div>

          <div className="space-y-2">
            <div
              className="flex items-center gap-1"
              role="radiogroup"
              aria-label="Nota do atendimento"
              onMouseLeave={() => setHoverNota(0)}
            >
              {NOTE_LABELS.map((label, index) => {
                const value = index + 1;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={nota === value}
                    aria-label={`${value} ${value === 1 ? 'estrela' : 'estrelas'} — ${label}`}
                    onClick={() => setNota(value)}
                    onMouseEnter={() => setHoverNota(value)}
                    className="p-1 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    <Star
                      className={`h-8 w-8 transition-colors ${
                        value <= shownNota ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-muted-foreground h-5">{shownNota ? NOTE_LABELS[shownNota - 1] : ''}</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="review-comment" className="text-sm font-medium text-foreground">
              Comentário (opcional)
            </label>
            <textarea
              id="review-comment"
              value={comentario}
              maxLength={COMMENT_MAX_LENGTH}
              onChange={(e) => setComentario(e.target.value)}
              rows={4}
              className="w-full rounded-xl border border-border bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="Conte como foi o atendimento"
            />
            <p className="text-xs text-muted-foreground text-right">
              {comentario.length}/{COMMENT_MAX_LENGTH}
            </p>
          </div>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Enviando...' : 'Enviar avaliação'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
