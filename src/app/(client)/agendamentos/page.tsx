import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Calendar, 
  Clock, 
  MapPin, 
  User, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  ChevronRight,
  Filter,
  Search,
  CalendarDays,
  Sparkles
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useClienteAgendamentos } from '@/hooks/useClienteQueries';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { fetchApi } from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { formatBRL } from '@/lib/utils';
import { extractHorariosDisponiveis } from '@/lib/apiHelpers';
import { isSlotInPast } from '@/lib/agendaSlots';
import { useToast } from '@/contexts/ToastContext';
import { getFriendlyErrorMessage } from '@/lib/errors';

/** `yyyy-MM-dd` → Date local (meia-noite), sem o deslocamento de fuso de `new Date('yyyy-MM-dd')`. */
function parseLocalDate(value: string): Date | null {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function todayInputValue(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

interface Agendamento {
  id: number;
  dataAgendamento: string;
  servicoNome: string;
  profissionalNome?: string;
  profissionalId?: string;
  status?: 'Pendente' | 'Confirmado' | 'Finalizado' | 'Cancelado' | 'NaoCompareceu' | string;
  comercioId?: number;
  comercioNome?: string;
  estabelecimento?: string;
  valor?: number | null;
  horaAgendamento?: string;
  servicoId?: number;
}

export default function ClientDashboardPage() {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : undefined;
  const { data: agendamentos = [], isPending: isLoading } = useClienteAgendamentos<Agendamento>(userId);
  const [activeTab, setActiveTab] = useState('Todos');
  // `GET /api/Agenda/Cliente` só devolve agendamentos futuros pendentes ou confirmados;
  // concluídos e cancelados ficam no Histórico.
  const tabs = ['Todos', 'Pendentes', 'Confirmados'];
  const [searchTerm, setSearchTerm] = useState('');
  const queryClient = useQueryClient();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  
  // Reagendamento state
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [rescheduleTimes, setRescheduleTimes] = useState<string[]>([]);
  const [isLoadingRescheduleTimes, setIsLoadingRescheduleTimes] = useState(false);
  const toast = useToast();

  const [selectedAgendamentoId, setSelectedAgendamentoId] = useState<number | null>(null);
  const [selectedAgendamento, setSelectedAgendamento] = useState<Agendamento | null>(null);

  const agendamentosList = agendamentos;

  const handleCancelAgendamento = async () => {
    if (!selectedAgendamentoId) return;
    try {
      await fetchApi(`/api/Agenda/Cancelar/${selectedAgendamentoId}`, { method: 'DELETE' });
      if (userId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.clienteAgendamentos(userId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.clienteHistorico(userId) });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setCancelModalOpen(false);
      setSelectedAgendamentoId(null);
      setSelectedAgendamento(null);
    }
  };

  // Horários livres do mesmo profissional/serviço no dia escolhido (mesma rota do fluxo de agendamento).
  useEffect(() => {
    const agendamento = selectedAgendamento;
    const date = parseLocalDate(rescheduleDate);
    if (!rescheduleModalOpen || !agendamento || !date) {
      setRescheduleTimes([]);
      return;
    }
    if (!agendamento.profissionalId || !agendamento.servicoId || !agendamento.comercioId) {
      setRescheduleTimes([]);
      return;
    }

    let isMounted = true;
    setIsLoadingRescheduleTimes(true);
    setRescheduleTime('');
    const query = new URLSearchParams({
      dataEscolhida: date.toISOString(),
      servicoId: String(agendamento.servicoId),
      profissionalId: agendamento.profissionalId,
      comercioId: String(agendamento.comercioId),
    });
    fetchApi(`/api/Agenda/Agenda-Horarios/?${query.toString()}`, { skipToast: true, notFoundAsEmpty: true })
      .then((data) => {
        if (!isMounted) return;
        const times = extractHorariosDisponiveis(data)
          .map((t) => t.slice(0, 5))
          .filter((t) => !isSlotInPast(date, t));
        setRescheduleTimes(times);
      })
      .catch(() => {
        if (isMounted) setRescheduleTimes([]);
      })
      .finally(() => {
        if (isMounted) setIsLoadingRescheduleTimes(false);
      });
    return () => {
      isMounted = false;
    };
  }, [rescheduleModalOpen, rescheduleDate, selectedAgendamento]);

  const closeRescheduleModal = () => {
    setRescheduleModalOpen(false);
    setSelectedAgendamentoId(null);
    setSelectedAgendamento(null);
    setRescheduleDate('');
    setRescheduleTime('');
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const date = parseLocalDate(rescheduleDate);
    if (!selectedAgendamentoId || !date || !rescheduleTime) return;
    if (!rescheduleTimes.includes(rescheduleTime)) {
      toast.error('Escolha um dos horários disponíveis.');
      return;
    }

    setIsRescheduling(true);
    try {
      // Meio-dia local: a data continua a mesma em qualquer fuso (igual ao fluxo de agendamento).
      const payload: Record<string, unknown> = {
        data: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).toISOString(),
        horario: rescheduleTime.length === 5 ? `${rescheduleTime}:00` : rescheduleTime
      };
      if (selectedAgendamento?.profissionalId) {
        payload.idProfissional = selectedAgendamento.profissionalId;
      }
      if (selectedAgendamento?.servicoId) {
        payload.idServico = selectedAgendamento.servicoId;
      }
      
      await fetchApi(`/api/Agenda/Reagendar/${selectedAgendamentoId}`, { 
        method: 'PUT',
        body: payload,
        skipToast: true,
      });
      
      if (userId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.clienteAgendamentos(userId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.clienteHistorico(userId) });
      }
      toast.success('Agendamento reagendado!');
      closeRescheduleModal();
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Não foi possível reagendar.'));
    } finally {
      setIsRescheduling(false);
    }
  };

  const getStatusConfig = (status?: string) => {
    const s = (status || '').toLowerCase();
    switch (s) {
      case 'confirmado':
        return {
          label: 'Confirmado',
          icon: <CheckCircle2 className="h-4 w-4" />,
          color: 'bg-green-500/10 text-green-600 border-green-500/20',
          dot: 'bg-green-500'
        };
      case 'cancelado':
        return {
          label: 'Cancelado',
          icon: <XCircle className="h-4 w-4" />,
          color: 'bg-red-500/10 text-red-600 border-red-500/20',
          dot: 'bg-red-500'
        };
      case 'concluído':
      case 'concluido':
      case 'finalizado':
        return {
          label: 'Concluído',
          icon: <CheckCircle2 className="h-4 w-4" />,
          color: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
          dot: 'bg-blue-500'
        };
      case 'pendente':
        return {
          label: 'Pendente',
          icon: <AlertCircle className="h-4 w-4" />,
          color: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
          dot: 'bg-amber-500'
        };
      case 'naocompareceu':
        return {
          label: 'Não compareceu',
          icon: <XCircle className="h-4 w-4" />,
          color: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
          dot: 'bg-slate-500'
        };
      default:
        return {
          label: status || '',
          icon: <CheckCircle2 className="h-4 w-4" />,
          color: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
          dot: 'bg-slate-500'
        };
    }
  };

  const filteredAgendamentos = agendamentosList.filter(a => {
    const rawStatus = (a.status || '').toLowerCase();
    if (activeTab === 'Pendentes' && rawStatus !== 'pendente') return false;
    if (activeTab === 'Confirmados' && rawStatus !== 'confirmado') return false;

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const servico = (a.servicoNome || '').toLowerCase();
      const prof = (a.profissionalNome || '').toLowerCase();
      const estab = (a.comercioNome ?? a.estabelecimento ?? '').toLowerCase();
      return servico.includes(term) || prof.includes(term) || estab.includes(term);
    }
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-10 animate-in fade-in duration-700">
      {/* Header Section */}
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-600 to-blue-700 p-10 text-white shadow-2xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-4xl font-extrabold tracking-tight flex items-center gap-3">
              <CalendarDays className="h-10 w-10 text-white/80" />
              Próximos Agendamentos
            </h1>
            <p className="text-indigo-100 text-lg">Mantenha-se organizado e nunca perca um horário.</p>
          </div>
          <Button 
            className="bg-white text-indigo-600 hover:bg-indigo-50 font-bold px-8 h-12 rounded-2xl shadow-lg transition-all hover:scale-105"
            onClick={() => window.location.href = '/app'}
          >
            Novo Agendamento
          </Button>
        </div>
        <Sparkles className="absolute right-[-20px] bottom-[-20px] w-64 h-64 text-white/10 -rotate-12" />
      </div>

      {/* Tabs / Filter Section */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex p-1.5 bg-accent/50 rounded-2xl border border-border overflow-x-auto no-scrollbar max-w-full">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`
                px-6 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap
                ${activeTab === tab
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
                }
              `}
            >
              {tab}
            </button>
          ))}
        </div>
        
        <div className="relative w-full md:w-64">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input 
            type="text" 
            placeholder="Buscar serviço..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-card border border-border rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
          />
        </div>
      </div>

      {/* Grid Content */}
      <AnimatePresence mode="wait">
        {isLoading ? (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-64 rounded-[2rem]" />
            ))}
          </motion.div>
        ) : filteredAgendamentos.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-32 text-center"
          >
            <div className="w-24 h-24 bg-accent rounded-full flex items-center justify-center mb-6">
              <Calendar className="h-10 w-10 text-muted-foreground opacity-20" />
            </div>
            <h3 className="text-2xl font-bold text-foreground">Tudo limpo por aqui!</h3>
            <p className="text-muted-foreground mt-2 max-w-xs">Você não tem agendamentos {activeTab === 'Todos' ? '' : activeTab.toLowerCase()} no momento.</p>
            <Link to="/app/historico" className="mt-4 text-sm font-semibold text-primary hover:underline">
              Ver atendimentos concluídos e cancelados
            </Link>
          </motion.div>
        ) : (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredAgendamentos.map((agendamento) => {
              const data = new Date(agendamento.dataAgendamento);
              const isValidDate = !isNaN(data.getTime());
              const config = getStatusConfig(agendamento.status);
              const profNome = agendamento.profissionalNome || '';
              const estabNome = agendamento.comercioNome ?? agendamento.estabelecimento;
              const rawHora = agendamento.horaAgendamento;
              const formattedTime = rawHora ? String(rawHora).slice(0, 5) : 'Não informada';
              const temValor = typeof agendamento.valor === 'number' && agendamento.valor > 0;
              const isPendenteOuConfirmado = config.label === 'Pendente' || config.label === 'Confirmado';
              
              return (
                <motion.div
                  layout
                  key={agendamento.id}
                  className="group bg-card border border-border rounded-[2rem] p-6 hover:shadow-xl hover:border-primary/20 transition-all duration-300 relative overflow-hidden"
                >
                  <div className="space-y-6">
                    {/* Status & Badge */}
                    <div className="flex items-center gap-2">
                      <div className={`px-4 py-1.5 rounded-full border text-xs font-bold flex items-center gap-2 ${config.color}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
                        {config.label}
                      </div>
                    </div>

                    {/* Service Info */}
                    <div>
                      <h3 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                        {agendamento.servicoNome}
                      </h3>
                      {estabNome && (
                        <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {estabNome}
                        </p>
                      )}
                    </div>

                    {/* Date & Time Box */}
                    <div className="grid grid-cols-2 gap-3 bg-accent/30 p-4 rounded-2xl border border-border/50">
                      <div className="flex flex-col items-center justify-center border-r border-border/50">
                        <span className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider mb-1">Data</span>
                        <span className="text-sm font-bold">{isValidDate ? format(data, "dd/MM/yyyy") : '--/--/----'}</span>
                      </div>
                      <div className="flex flex-col items-center justify-center">
                        <span className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider mb-1">Hora</span>
                        <span className="text-sm font-bold">{formattedTime}</span>
                      </div>
                    </div>

                    {/* Professional */}
                    <div className="flex items-center justify-between pt-2">
                      {profNome ? (
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold">
                            {profNome.charAt(0)}
                          </div>
                          <div>
                            <p className="text-[10px] font-bold uppercase text-muted-foreground">Profissional</p>
                            <p className="text-sm font-bold">{profNome}</p>
                          </div>
                        </div>
                      ) : (
                        <div />
                      )}
                      <div className="text-right">
                        <p className="text-[10px] font-bold uppercase text-muted-foreground">Valor</p>
                        <p className="text-sm font-extrabold text-foreground">
                          {temValor ? formatBRL(Number(agendamento.valor)) : 'A consultar'}
                        </p>
                      </div>
                    </div>

                    {/* Action */}
                    <div className="pt-4 border-t border-border/50 flex gap-3">
                      {isPendenteOuConfirmado && (
                        <Button 
                          variant="outline" 
                          className="flex-1 rounded-xl h-10 font-bold text-xs hover:bg-primary/5 hover:text-primary hover:border-primary/20"
                          onClick={() => {
                            setSelectedAgendamentoId(agendamento.id);
                            setSelectedAgendamento(agendamento);
                            const currentDate = agendamento.dataAgendamento?.split('T')[0] || '';
                            setRescheduleDate(currentDate >= todayInputValue() ? currentDate : todayInputValue());
                            setRescheduleTime('');
                            setRescheduleModalOpen(true);
                          }}
                        >
                          Reagendar
                        </Button>
                      )}
                      {isPendenteOuConfirmado && (
                        <Button 
                          variant="ghost" 
                          className="flex-1 rounded-xl h-10 font-bold text-xs text-red-500 hover:text-red-600 hover:bg-red-50"
                          onClick={() => {
                            setSelectedAgendamentoId(agendamento.id);
                            setSelectedAgendamento(agendamento);
                            setCancelModalOpen(true);
                          }}
                        >
                          Cancelar
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setSelectedAgendamentoId(null);
        }}
        onConfirm={handleCancelAgendamento}
        title="Cancelar Agendamento"
        description="Tem certeza que deseja cancelar este agendamento? Esta ação não pode ser desfeita."
        confirmLabel="Sim, cancelar"
        cancelLabel="Voltar"
        variant="destructive"
      />

      <Modal
        isOpen={rescheduleModalOpen}
        onClose={closeRescheduleModal}
        title="Reagendar Serviço"
      >
        <form onSubmit={handleReschedule} className="space-y-6">
          <p className="text-sm text-muted-foreground">
            Escolha a nova data e horário para o seu agendamento.
          </p>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="reschedule-date" className="text-sm font-bold text-foreground">Nova Data</label>
              <Input 
                id="reschedule-date"
                type="date" 
                required 
                min={todayInputValue()}
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <span className="text-sm font-bold text-foreground block">Novo Horário</span>
              {isLoadingRescheduleTimes ? (
                <p className="text-sm text-muted-foreground">Carregando horários...</p>
              ) : rescheduleTimes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum horário livre nesse dia. Escolha outra data.
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Horários disponíveis">
                  {rescheduleTimes.map((time) => (
                    <button
                      key={time}
                      type="button"
                      role="radio"
                      aria-checked={rescheduleTime === time}
                      onClick={() => setRescheduleTime(time)}
                      className={`rounded-xl border px-2 py-2 text-sm font-semibold transition-all ${
                        rescheduleTime === time
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border hover:border-primary/40 hover:bg-primary/5'
                      }`}
                    >
                      {time}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button 
              type="button" 
              variant="outline" 
              onClick={closeRescheduleModal}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isRescheduling || !rescheduleTime}>
              {isRescheduling ? 'Salvando...' : 'Confirmar Reagendamento'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
