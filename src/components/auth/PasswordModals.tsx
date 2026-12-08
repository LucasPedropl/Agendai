import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordRequirements } from '@/components/ui/password-requirements';
import { fetchApi } from '@/lib/api';
import { getFriendlyErrorMessage } from '@/lib/errors';
import { isValidPassword, PASSWORD_INVALID_MESSAGE } from '@/lib/passwordRules';
import { useToast } from '@/contexts/ToastContext';

interface ModalControlProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ForgotPasswordModalProps extends ModalControlProps {
  initialEmail?: string;
}

/**
 * "Esqueceu a senha?": `POST /api/Login/Esqueci-Senha`. A API responde igual exista ou não o
 * e-mail (não revela quem tem conta), então a tela também mostra sempre a mesma mensagem.
 */
export function ForgotPasswordModal({ isOpen, onClose, initialEmail = '' }: ForgotPasswordModalProps) {
  const [email, setEmail] = useState(initialEmail);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setEmail(initialEmail);
      setIsSent(false);
      setError('');
    }
  }, [isOpen, initialEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');
    try {
      await fetchApi('/api/Login/Esqueci-Senha', {
        method: 'POST',
        body: { email: email.trim() },
        skipToast: true,
      });
      setIsSent(true);
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Não foi possível enviar o e-mail agora. Tente de novo.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Recuperar senha" size="sm">
      {isSent ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Se <strong className="text-foreground">{email.trim()}</strong> tiver conta no Agendai, você vai
            receber um e-mail com o link para criar uma nova senha. Confira também a caixa de spam.
          </p>
          <Button type="button" className="w-full" onClick={onClose}>
            Entendi
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Informe o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.
          </p>
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground" htmlFor="forgot-email">E-mail</label>
            <Input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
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
              {isSubmitting ? 'Enviando...' : 'Enviar link'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/** "Trocar senha" com a sessão aberta: `PUT /api/Usuario/Trocar-Senha`. */
export function ChangePasswordModal({ isOpen, onClose }: ModalControlProps) {
  const toast = useToast();
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmarSenha('');
      setError('');
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (novaSenha !== confirmarSenha) {
      setError('A nova senha e a confirmação não conferem.');
      return;
    }
    if (!isValidPassword(novaSenha)) {
      setError(PASSWORD_INVALID_MESSAGE);
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      await fetchApi('/api/Usuario/Trocar-Senha', {
        method: 'PUT',
        body: { senhaAtual, novaSenha, confirmarSenha },
        skipToast: true,
      });
      toast.success('Senha alterada com sucesso!');
      onClose();
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Não foi possível trocar a senha.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Trocar senha" size="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground" htmlFor="current-password">Senha atual</label>
          <Input
            id="current-password"
            type="password"
            required
            value={senhaAtual}
            onChange={(e) => setSenhaAtual(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground" htmlFor="change-new-password">Nova senha</label>
          <Input
            id="change-new-password"
            type="password"
            required
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            autoComplete="new-password"
          />
          <PasswordRequirements password={novaSenha} />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground" htmlFor="change-confirm-password">
            Confirmar nova senha
          </label>
          <Input
            id="change-confirm-password"
            type="password"
            required
            value={confirmarSenha}
            onChange={(e) => setConfirmarSenha(e.target.value)}
            autoComplete="new-password"
          />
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
            {isSubmitting ? 'Salvando...' : 'Trocar senha'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
