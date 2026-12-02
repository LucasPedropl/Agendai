import { AlertCircle } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';

/** Mostrado quando o usuário (ex.: profissional recém-cadastrado) ainda não está vinculado a nenhum comércio. */
export function NoComercioState() {
  return (
    <EmptyState
      icon={AlertCircle}
      title="Nenhum estabelecimento vinculado"
      description="Você precisa ser convidado por um estabelecimento para ver esta área. Peça ao responsável para enviar o convite para o seu e-mail."
    />
  );
}
