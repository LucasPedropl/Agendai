import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { fetchApi } from '@/lib/api';
import { isValidPassword, PASSWORD_INVALID_MESSAGE } from '@/lib/passwordRules';
import { PasswordRequirements } from '@/components/ui/password-requirements';
import { CheckCircle2, Eye, EyeOff, ArrowRight, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { User } from '@/types';
import { GoogleLogin } from '@react-oauth/google';
import { getFriendlyErrorMessage, isApiError } from '@/lib/errors';

const PENDING_CPF_MISMATCH_API_MESSAGE = 'Dados cadastrais incompatíveis com o cadastro existente.';
const PENDING_CPF_MISMATCH_USER_MESSAGE =
  'Não foi possível concluir o cadastro com este convite. Fale com o estabelecimento.';

export default function CadastroPage() {
  const { type, '*': splat } = useParams<{ type: string, '*': string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  // Try to get params from search params first, then from the "splat" (remainder of the path)
  const getParam = (name: string) => {
    const fromQuery = searchParams.get(name);
    if (fromQuery) return fromQuery;
    
    // If not in query, try to find in the splat (e.g., "comercioId=1&email=test@test.com")
    if (splat) {
      const pairs = splat.split('&');
      for (const pair of pairs) {
        const [key, value] = pair.split('=');
        if (key === name) return decodeURIComponent(value);
      }
    }
    return '';
  };
  
  const initialEmail = getParam('email');
  const initialComercioId = getParam('comercioId');
  // Token do e-mail de convite: a API confere que o convite é mesmo para este e-mail.
  const inviteToken = getParam('token');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  // Convite: a API já ativa a conta no cadastro (sem e-mail de confirmação).
  const [isAccountActive, setIsAccountActive] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { login } = useAuth();
  
  const [step, setStep] = useState(initialEmail ? 1 : 1); // Start at step 1 anyway

  const [googleBtnWidth, setGoogleBtnWidth] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const estimated = window.innerWidth - 32;
      return Math.min(400, Math.max(200, Math.floor(estimated)));
    }
    return 400;
  });
  const googleContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = googleContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const width = el.clientWidth;
      if (width > 0) {
        const clamped = Math.min(400, Math.max(200, Math.floor(width)));
        setGoogleBtnWidth((prev) => (prev !== clamped ? clamped : prev));
      }
    };

    updateWidth();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (width > 0) {
          const clamped = Math.min(400, Math.max(200, Math.floor(width)));
          setGoogleBtnWidth((prev) => (prev !== clamped ? clamped : prev));
        }
      }
    });

    ro.observe(el);
    return () => ro.disconnect();
  }, [step]);

  const isCliente = type === 'cliente';
  const isProfissional = type === 'profissional';
  const isEstabelecimento = type === 'estabelecimento';

  const getTipoPermissao = () => {
    if (isCliente) return 0;
    if (isProfissional) return 1;
    if (isEstabelecimento) return 2;
    return 0;
  };

  const [formData, setFormData] = useState({
    nome: '',
    sobrenome: '',
    cpf: '',
    telefone: '',
    dataNascimento: '',
    email: initialEmail,
    comercioId: initialComercioId,
    password: '',
    confirmPassword: ''
  });

  useEffect(() => {
    if (initialEmail) {
      setFormData(prev => ({ ...prev, email: initialEmail }));
    }
    if (initialComercioId) {
      setFormData(prev => ({ ...prev, comercioId: initialComercioId }));
    }
  }, [initialEmail, initialComercioId]);

  const formatCPF = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})/, '$1-$2')
      .replace(/(-\d{2})\d+?$/, '$1');
  };

  const formatCNPJ = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/(\d{2})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1/$2')
      .replace(/(\d{4})(\d{1,2})/, '$1-$2')
      .replace(/(-\d{2})\d+?$/, '$1');
  };

  const formatTelefone = (value: string) => {
    const v = value.replace(/\D/g, '');
    if (v.length <= 10) {
      return v
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{4})(\d)/, '$1-$2')
        .replace(/(-\d{4})\d+?$/, '$1');
    }
    return v
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{5})(\d)/, '$1-$2')
      .replace(/(-\d{4})\d+?$/, '$1');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value;
    if (e.target.id === 'cpf') {
      value = formatCPF(value);
    } else if (e.target.id === 'telefone') {
      value = formatTelefone(value);
    }
    setFormData({ ...formData, [e.target.id]: value });
  };

  const generateValidCPF = () => {
    const randomDigit = () => Math.floor(Math.random() * 10);
    const n = Array.from({ length: 9 }, randomDigit);

    let d1 = n.reduce((total, number, index) => total + number * (10 - index), 0);
    d1 = 11 - (d1 % 11);
    if (d1 >= 10) d1 = 0;

    let d2 = n.reduce((total, number, index) => total + number * (11 - index), 0) + d1 * 2;
    d2 = 11 - (d2 % 11);
    if (d2 >= 10) d2 = 0;

    return [...n, d1, d2].join('');
  };

  const handleFillRandomData = () => {
    const randomString = Math.random().toString(36).substring(2, 8);
    
    const today = new Date();
    const minAgeDate = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
    const randomPastDate = new Date(minAgeDate.getTime() - Math.random() * (10 * 365 * 24 * 60 * 60 * 1000));
    const formattedRandomDate = randomPastDate.toISOString().split('T')[0];

    const validCpf = generateValidCPF();
    const randomPhone = `279${Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).join('')}`;

    setFormData({
      ...formData,
      nome: `User${randomString}`,
      sobrenome: 'Test',
      cpf: formatCPF(validCpf),
      telefone: formatTelefone(randomPhone),
      dataNascimento: formattedRandomDate,
      email: formData.email || `test_${randomString}@example.com`,
      password: 'Senha@123',
      confirmPassword: 'Senha@123'
    });
  };

  const handleNextStep = () => {
    setError('');
    // Basic validation before moving to next step
    if (step === 1 && (!formData.nome || !formData.sobrenome || !formData.cpf)) {
      setError('Preencha todos os campos para continuar.');
      return;
    }
    if (step === 2 && (!formData.telefone || !formData.dataNascimento)) {
      setError('Preencha todos os campos para continuar.');
      return;
    }
    if (step === 3 && (!formData.email || !formData.password || !formData.confirmPassword)) {
      if (formData.password !== formData.confirmPassword) {
        setError('As senhas não coincidem.');
        return;
      }
      // Se for o último passo, o form será submetido pelo onSubmit
      return;
    }
    
    setStep(prev => prev + 1);
  };

  const handlePrevStep = () => {
    setError('');
    setStep(prev => prev - 1);
  };

  const handleSocialLogin = async (tokenPayload: { idToken: string }) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetchApi('/api/Login/google-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(tokenPayload),
      });

      const token = response.token || response.accessToken || (typeof response === 'string' ? response : '');
      if (!token) {
        throw new Error('Não foi possível concluir o login com o Google.');
      }

      const realType: 'cliente' | 'profissional' | 'estabelecimento' =
        type === 'profissional' || type === 'estabelecimento' ? type : 'cliente';

      const buildMockUser = (userType: 'cliente' | 'profissional' | 'estabelecimento'): User => {
        const id = response.id || response.usuarioId || 1;
        const nome = String(response.nome || 'Usuário');
        const userEmail = String(response.email || formData.email || '');

        if (userType === 'cliente') {
          return { id: String(id), nome, email: userEmail, tipo: 'cliente' };
        }
        if (userType === 'profissional') {
          return { id: String(id), nome, email: userEmail } as User;
        }
        return {
          id: Number(id) || 1,
          nome,
          email: userEmail,
          endereco: '',
          imagem: '',
          avaliacao: 5,
          totalAvaliacoes: 0,
          horarioFuncionamento: '',
          tipo: 'estabelecimento',
        };
      };

      const mockUser = buildMockUser(realType);
      
      login(mockUser, token, realType);

      navigate(realType === 'cliente' ? '/app' : '/estabelecimento/dashboard');
    } catch (err: unknown) {
      console.error(err);
      setError(
        getFriendlyErrorMessage(
          err,
          'Não foi possível entrar com o Google. Tente novamente.',
        ),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    if (!isValidPassword(formData.password)) {
      setError(PASSWORD_INVALID_MESSAGE);
      return;
    }

    setIsLoading(true);
    setError('');
    
    try {
      let formattedDate = formData.dataNascimento;
      if (formattedDate) {
        const dateObj = new Date(formattedDate);
        if (!isNaN(dateObj.getTime())) {
          formattedDate = dateObj.toISOString();
        }
      }

      const userPayload = {
        nome: formData.nome,
        sobrenome: formData.sobrenome,
        cpf: formData.cpf.replace(/\D/g, ''),
        telefone: formData.telefone.replace(/\D/g, ''),
        dataNascimento: formattedDate,
        email: formData.email,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        tipoPermissao: getTipoPermissao(),
        comercioId: formData.comercioId ? parseInt(formData.comercioId) : 0,
        ...(inviteToken ? { token: inviteToken } : {}),
      };

      const response = await fetchApi('/api/Login/Registrar', {
        method: 'POST',
        body: userPayload,
        skipToast: true,
      });

      const responseMessage =
        response && typeof response === 'object' && 'message' in response
          ? String((response as { message?: unknown }).message ?? '')
          : '';
      setIsAccountActive(/j[aá] est[aá] ativa/i.test(responseMessage));
      setIsSuccess(true);
    } catch (err: unknown) {
      console.error(err);
      const isPendingCpfMismatch = isApiError(err) && err.rawMessage === PENDING_CPF_MISMATCH_API_MESSAGE;
      const message = isPendingCpfMismatch
        ? PENDING_CPF_MISMATCH_USER_MESSAGE
        : getFriendlyErrorMessage(err, 'Não foi possível concluir o cadastro. Verifique os dados e tente novamente.');
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="flex min-h-[calc(100vh-160px)] items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-950/40">
              <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <CardTitle className="text-2xl font-bold text-foreground">Cadastro Realizado!</CardTitle>
            <CardDescription className="text-base mt-2 text-muted-foreground">
              {isAccountActive ? (
                <>Sua conta <strong>{formData.email}</strong> já está ativa.</>
              ) : (
                <>Enviamos um email de confirmação para <strong>{formData.email}</strong>.</>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-6">
              {isAccountActive
                ? 'Entre com o seu e-mail e a senha que você acabou de criar.'
                : 'Por favor, verifique sua caixa de entrada e clique no link enviado para ativar sua conta. Você só poderá fazer login após a ativação.'}
            </p>
            <Button onClick={() => navigate(`/login?type=${type}`)} className="w-full">
              Ir para o Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const renderStepContent = () => {
    switch (step) {
      case 1:
        return (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="nome">Nome</label>
                <Input id="nome" required placeholder="Ex: João" value={formData.nome} onChange={handleChange} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="sobrenome">Sobrenome</label>
                <Input id="sobrenome" required placeholder="Ex: Silva" value={formData.sobrenome} onChange={handleChange} />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="cpf">CPF</label>
              <Input id="cpf" required placeholder="000.000.000-00" maxLength={14} value={formData.cpf} onChange={handleChange} />
            </div>
          </>
        );
      case 2:
        return (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="telefone">Telefone</label>
              <Input id="telefone" required placeholder="(00) 00000-0000" maxLength={15} value={formData.telefone} onChange={handleChange} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="dataNascimento">Data de Nascimento</label>
              <Input id="dataNascimento" type="date" required value={formData.dataNascimento} onChange={handleChange} />
            </div>
          </>
        );
      case 3:
        return (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="email">Email</label>
              <Input id="email" type="email" required placeholder="exemplo@email.com" value={formData.email} onChange={handleChange} disabled={!!initialEmail} />
            </div>
            <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="password">Senha</label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Mínimo 8 caracteres"
                    value={formData.password}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <PasswordRequirements password={formData.password} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="confirmPassword">Confirmar Senha</label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Repita a senha"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    aria-invalid={
                      formData.confirmPassword.length > 0 && formData.password !== formData.confirmPassword
                    }
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {formData.confirmPassword.length > 0 && formData.password !== formData.confirmPassword ? (
                  <p className="text-xs text-destructive" role="alert">
                    As senhas não coincidem.
                  </p>
                ) : null}
              </div>
          </>
        );
      default:
        return null;
    }
  };

  const totalSteps = 3;
  const isLastStep = step === totalSteps;

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Criar Conta</h1>
        <p className="mt-2 text-muted-foreground">
          Cadastre-se como {isCliente ? 'Cliente' : isProfissional ? 'Profissional' : 'Estabelecimento'}
        </p>
      </div>

      <div className="mb-6">
        <div className="flex justify-between text-xs font-medium text-muted-foreground mb-2">
          <span>Etapa {step} de {totalSteps}</span>
          <span>{Math.round((step / totalSteps) * 100)}%</span>
        </div>
        <div className="w-full bg-muted rounded-full h-2">
          <div 
            className="bg-primary h-2 rounded-full transition-all duration-300" 
            style={{ width: `${(step / totalSteps) * 100}%` }}
          ></div>
        </div>
      </div>

      <form onSubmit={isLastStep ? handleRegister : (e) => { e.preventDefault(); handleNextStep(); }} className="space-y-6">
        
        {step === 1 && (
          <>
            <div ref={googleContainerRef} className="w-full flex justify-center">
              <GoogleLogin
                key={googleBtnWidth}
                onSuccess={(credentialResponse) => {
                  if (credentialResponse.credential) {
                    handleSocialLogin({ idToken: credentialResponse.credential });
                  }
                }}
                onError={() => {
                  setError('Falha ao autenticar com o Google.');
                }}
                type="standard"
                theme="outline"
                size="large"
                text="signup_with"
                width={googleBtnWidth}
              />
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-3 text-muted-foreground">Ou continue com e-mail</span>
              </div>
            </div>
          </>
        )}

        {error && (
          <div className="rounded-xl bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}
        
        <div className="space-y-4">
          {renderStepContent()}
        </div>

        <div className="flex gap-3 pt-2">
          {step > 1 && (
            <Button type="button" variant="outline" onClick={handlePrevStep} className="w-1/3">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Voltar
            </Button>
          )}
          
          <Button type="submit" className={step > 1 ? "w-2/3" : "w-full"} disabled={isLoading}>
            {isLastStep ? (
              isLoading ? 'Cadastrando...' : 'Finalizar Cadastro'
            ) : (
              <>
                Avançar
                <ArrowRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
        
        {import.meta.env.DEV && (
          <Button
            type="button"
            variant="outline"
            className="w-full border-dashed border-border text-muted-foreground hover:text-foreground"
            onClick={handleFillRandomData}
          >
            Preencher Dados Aleatórios (Dev)
          </Button>
        )}
      </form>
      <div className="mt-6 text-center text-sm text-muted-foreground">
        Já tem uma conta?{' '}
        <Link to={`/login?type=${type}`} className="text-primary font-semibold hover:underline">
          Entrar
        </Link>
      </div>
    </div>
  );
}
