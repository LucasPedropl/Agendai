import { useState } from 'react';
import { Star } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useClienteAvaliacoes, useClienteHistorico } from '@/hooks/useClienteQueries';
import { Button } from '@/components/ui/button';
import { ReviewModal, type ReviewTarget } from '@/features/avaliacoes/components/ReviewModal';
import { PageHeader } from '@/components/ui/page-header';
import { PageLoader } from '@/components/ui/page-loader';
import { EmptyState } from '@/components/ui/empty-state';
import { Card } from '@/components/ui/card';

interface Review {
  id: string | number;
  servico: string;
  profissional: string;
  dataServico: string;
  nota: number;
  comentario: string;
  comercioNome?: string;
}

interface HistoryItem {
  id?: number;
  dataAgendamento: string;
  horaAgendamento?: string;
  servicoNome: string;
  profissionalNome?: string;
  comercioNome?: string;
  estabelecimento?: string;
  status: string;
  avaliacaoId?: number | null;
}

export default function ClientAvaliacoesPage() {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : undefined;
  const { data: reviews = [], isPending: isLoading } = useClienteAvaliacoes<Review>(userId);
  const reviewsList = reviews;
  const { data: history = [] } = useClienteHistorico<HistoryItem>(userId);
  // Atendimentos concluídos que ainda não têm avaliação (o e-mail de conclusão manda o cliente para cá).
  const pendingReviews = history.filter((item) => item.status === 'Finalizado' && item.id && !item.avaliacaoId);
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="Minhas Avaliações"
        description="Veja o que você achou dos serviços realizados."
      />

      {pendingReviews.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-foreground">Aguardando sua avaliação</h2>
          {pendingReviews.map((item) => (
            <Card key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">{item.servicoNome}</p>
                <p className="text-sm text-muted-foreground">
                  {[item.comercioNome ?? item.estabelecimento, item.profissionalNome].filter(Boolean).join(' • ')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(item.dataAgendamento).toLocaleDateString('pt-BR')}
                  {item.horaAgendamento ? ` às ${item.horaAgendamento.slice(0, 5)}` : ''}
                </p>
              </div>
              <Button
                className="rounded-xl gap-1.5"
                onClick={() =>
                  setReviewTarget({
                    agendamentoId: Number(item.id),
                    servicoNome: item.servicoNome,
                    comercioNome: item.comercioNome ?? item.estabelecimento,
                  })
                }
              >
                <Star className="h-4 w-4" /> Avaliar
              </Button>
            </Card>
          ))}
        </section>
      )}

      {isLoading ? (
        <PageLoader label="Carregando avaliações..." />
      ) : reviewsList.length === 0 && pendingReviews.length === 0 ? (
        <EmptyState
          icon={Star}
          title="Nenhuma avaliação encontrada"
          description="Após concluir um serviço, você poderá avaliar sua experiência aqui."
        />
      ) : reviewsList.length === 0 ? null : (
        <div className="space-y-4">
          {pendingReviews.length > 0 && (
            <h2 className="text-lg font-bold text-foreground">Suas avaliações</h2>
          )}
          {reviewsList.map((review) => (
            <Card key={review.id} className="p-6 hover:border-primary/20 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="font-semibold text-lg">{review.servico}</h3>
                  <p className="text-sm text-muted-foreground">
                    {review.comercioNome ? `${review.comercioNome} • ` : ''}Profissional: {review.profissional}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(review.dataServico).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-5 w-5 ${
                        i < review.nota ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
              {review.comentario && (
                <p className="mt-4 text-sm text-muted-foreground border-t pt-4">
                  {review.comentario}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
      <ReviewModal target={reviewTarget} userId={userId} onClose={() => setReviewTarget(null)} />
    </div>
  );
}
