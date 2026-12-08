import { useState, useEffect, useCallback } from 'react';
import { CreditCard, Trash2, Wallet, Store } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { fetchApi } from '@/lib/api';
import { normalizeApiList } from '@/lib/apiHelpers';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { getFriendlyErrorMessage } from '@/lib/errors';

interface SavedCard {
  id: number;
  nome: string;
  numero: string;
  validade: string;
}

/** Mostra só os 4 últimos dígitos: a tela nunca exibe o número inteiro do cartão. */
function maskCardNumber(numero: string): string {
  const digits = (numero ?? '').replace(/\D/g, '');
  return digits.length >= 4 ? `•••• •••• •••• ${digits.slice(-4)}` : '•••• •••• •••• ••••';
}

/**
 * Carteira do cliente.
 *
 * O cadastro de cartão fica fora do ar: a API ainda guarda número e CVV sem proteção, então o
 * front não envia dados de cartão para ela. Cartões antigos continuam listados para o cliente
 * poder removê-los.
 */
export default function ClientPagamentosPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [cards, setCards] = useState<SavedCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadCards = useCallback(async () => {
    if (!user?.id) return;
    setIsLoading(true);
    try {
      const data = await fetchApi(`/api/Cartoes/Todos/${user.id}`, {
        skipToast: true,
      } as RequestInit);
      const list = normalizeApiList<SavedCard>(data, ['Nenhum cartão']);
      setCards(list);
    } catch {
      setCards([]);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  const removeCard = async (id: number) => {
    try {
      await fetchApi(`/api/Cartoes/${id}`, { method: 'DELETE', skipToast: true });
      setCards((prev) => prev.filter((c) => c.id !== id));
      toast.success('Cartão removido.');
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Não foi possível remover o cartão.'));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-10 animate-in fade-in duration-700">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
          <Wallet className="h-8 w-8 text-primary" />
          Carteira Digital
        </h1>
        <p className="text-muted-foreground">Formas de pagamento dos seus agendamentos.</p>
      </div>

      <div className="bg-primary/5 border border-primary/15 rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6">
        <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center text-primary">
          <Store className="h-6 w-6" />
        </div>
        <div className="flex-1 text-center md:text-left space-y-1">
          <h2 className="font-bold text-foreground">Pagamento direto no estabelecimento</h2>
          <p className="text-sm text-muted-foreground">
            O pagamento pelo aplicativo ainda não está disponível. Você paga o atendimento no local, do
            jeito que o estabelecimento aceitar.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
        </div>
      ) : cards.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-foreground">Cartões salvos anteriormente</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <AnimatePresence>
              {cards.map((card) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  key={card.id}
                  className="relative overflow-hidden rounded-[2rem] p-8 border-2 bg-card text-foreground border-border"
                >
                  <div className="relative z-10 h-full flex flex-col justify-between space-y-8">
                    <div className="flex justify-between items-start">
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-60">Titular</p>
                        <h3 className="font-bold text-lg">{card.nome}</h3>
                      </div>
                      <CreditCard className="h-8 w-8 text-primary/20" />
                    </div>
                    <p className="text-xl font-medium tracking-[0.15em]">{maskCardNumber(card.numero)}</p>
                    <div className="flex justify-between items-end">
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider opacity-60">Validade</p>
                        <p className="text-sm font-bold">{card.validade}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCard(card.id)}
                        aria-label={`Remover cartão de ${card.nome}`}
                        className="p-2 rounded-xl hover:bg-red-500/10 text-red-400 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>
      ) : null}
    </div>
  );
}
