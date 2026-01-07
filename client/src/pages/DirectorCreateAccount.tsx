import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, ArrowLeft, Loader2, CheckCircle, Eye, EyeOff, Shield, Users } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import heroImage from "@/assets/image_1765906425402.png";

const createAccountSchema = z.object({
  firstName: z.string().min(2, "Nome deve avere almeno 2 caratteri"),
  lastName: z.string().min(2, "Cognome deve avere almeno 2 caratteri"),
  codiceFiscale: z.string().length(16, "Codice Fiscale deve avere 16 caratteri"),
  phoneNumber: z.string().min(6, "Numero di telefono non valido"),
  email: z.string().email("Email non valida"),
  password: z.string().min(8, "Password deve avere almeno 8 caratteri"),
  confirmPassword: z.string(),
  role: z.enum(['certification_manager', 'certification_inspector'])
}).refine((data) => data.password === data.confirmPassword, {
  message: "Le password non corrispondono",
  path: ["confirmPassword"],
});

type CreateAccountFormData = z.infer<typeof createAccountSchema>;

export default function DirectorCreateAccount() {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [createdAccount, setCreatedAccount] = useState<any>(null);

  const form = useForm<CreateAccountFormData>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      codiceFiscale: "",
      phoneNumber: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "certification_inspector"
    }
  });

  const createAccountMutation = useMutation({
    mutationFn: async (data: CreateAccountFormData) => {
      return await apiRequest('POST', '/api/certification/accounts', data);
    },
    onSuccess: (data) => {
      setCreatedAccount(data.account);
      toast({
        title: currentLanguage === 'it' ? "Account Creato!" : "Account Created!",
        description: currentLanguage === 'it' 
          ? `Account per ${data.account.firstName} ${data.account.lastName} creato con successo`
          : `Account for ${data.account.firstName} ${data.account.lastName} created successfully`,
      });
    },
    onError: (error: any) => {
      toast({
        title: currentLanguage === 'it' ? "Errore" : "Error",
        description: error.message || "Failed to create account",
        variant: "destructive",
      });
    }
  });

  const onSubmit = (data: CreateAccountFormData) => {
    createAccountMutation.mutate(data);
  };

  const handleCreateAnother = () => {
    setCreatedAccount(null);
    form.reset();
  };

  if (!isAuthenticated) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-96">
          <div className="text-banking-secondary">Redirecting...</div>
        </div>
      </Layout>
    );
  }

  if (createdAccount) {
    return (
      <Layout>
        <div className="relative min-h-[85vh] -m-6">
          <div 
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${heroImage})` }}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-slate-900/70 via-slate-800/50 to-slate-900/80" />
          </div>
          
          <div className="relative z-10 flex items-center justify-center min-h-[85vh] p-6">
            <div className="w-full max-w-2xl">
              <div 
                className="backdrop-blur-xl bg-white/20 border border-white/30 rounded-3xl shadow-2xl p-8"
                style={{ boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)' }}
              >
                <div className="text-center mb-6">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500/20 backdrop-blur-sm border border-emerald-400/30 mb-4">
                    <CheckCircle className="h-8 w-8 text-emerald-400" />
                  </div>
                  <h2 className="text-2xl font-bold text-white mb-2">
                    {currentLanguage === 'it' ? 'Account Creato con Successo!' : 'Account Created Successfully!'}
                  </h2>
                </div>

                <div className="backdrop-blur-md bg-white/10 rounded-2xl p-6 border border-white/20 mb-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-sm text-white/60 mb-1">{currentLanguage === 'it' ? 'Nome Completo' : 'Full Name'}</p>
                      <p className="font-semibold text-white">{createdAccount.firstName} {createdAccount.lastName}</p>
                    </div>
                    <div>
                      <p className="text-sm text-white/60 mb-1">Email</p>
                      <p className="font-semibold text-white">{createdAccount.email}</p>
                    </div>
                    <div>
                      <p className="text-sm text-white/60 mb-1">{currentLanguage === 'it' ? 'Ruolo' : 'Role'}</p>
                      <p className="font-semibold text-white">
                        {createdAccount.role === 'certification_manager' 
                          ? 'Manager'
                          : (currentLanguage === 'it' ? 'Ispettore' : 'Inspector')}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-white/60 mb-1">Digital Fingerprint</p>
                      <p className="font-mono text-sm bg-white/10 text-emerald-300 px-3 py-1 rounded-lg inline-block">
                        {createdAccount.digitalFingerprintId}
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className="flex gap-4">
                  <Button 
                    onClick={handleCreateAnother}
                    className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white border-0 h-12 rounded-xl font-medium"
                    data-testid="button-create-another"
                  >
                    <UserPlus className="mr-2 h-5 w-5" />
                    {currentLanguage === 'it' ? 'Crea Altro Account' : 'Create Another Account'}
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => navigate(createdAccount.role === 'certification_manager' ? '/director/managers' : '/director/inspectors')}
                    className="flex-1 bg-white/10 hover:bg-white/20 text-white border-white/30 h-12 rounded-xl font-medium backdrop-blur-sm"
                    data-testid="button-view-list"
                  >
                    <Users className="mr-2 h-5 w-5" />
                    {currentLanguage === 'it' ? 'Visualizza Lista' : 'View List'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="relative min-h-[85vh] -m-6">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroImage})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/60 via-slate-800/40 to-slate-900/70" />
        </div>
        
        <div className="relative z-10 pt-8 pb-12 px-6">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-center justify-between mb-8">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-xl bg-emerald-500/20 backdrop-blur-sm border border-emerald-400/30">
                    <Shield className="h-6 w-6 text-emerald-400" />
                  </div>
                  <h1 className="text-3xl font-bold text-white drop-shadow-lg">
                    {currentLanguage === 'it' ? 'Nuovo Account Certificazione' : 'New Certification Account'}
                  </h1>
                </div>
                <p className="text-white/70 text-lg ml-14">
                  {currentLanguage === 'it' 
                    ? 'Crea un nuovo account per Manager o Ispettore' 
                    : 'Create a new account for Manager or Inspector'}
                </p>
              </div>
              <Button 
                variant="outline"
                onClick={() => navigate('/')}
                className="bg-white/10 hover:bg-white/20 text-white border-white/30 backdrop-blur-sm"
                data-testid="button-back"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                {currentLanguage === 'it' ? 'Indietro' : 'Back'}
              </Button>
            </div>

            <div 
              className="backdrop-blur-xl bg-white/15 border border-white/25 rounded-3xl shadow-2xl overflow-hidden"
              style={{ boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)' }}
            >
              <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-8 py-5">
                <div className="flex items-center gap-3">
                  <UserPlus className="h-6 w-6 text-white" />
                  <h2 className="text-xl font-semibold text-white">
                    {currentLanguage === 'it' ? 'Dati Account' : 'Account Details'}
                  </h2>
                </div>
              </div>
              
              <div className="p-8">
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-white/90 font-medium">
                              {currentLanguage === 'it' ? 'Nome' : 'First Name'}
                            </FormLabel>
                            <FormControl>
                              <Input 
                                placeholder={currentLanguage === 'it' ? 'Mario' : 'John'} 
                                {...field} 
                                className="bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-emerald-400/50 focus:ring-emerald-400/20 h-12 rounded-xl backdrop-blur-sm"
                                data-testid="input-first-name"
                              />
                            </FormControl>
                            <FormMessage className="text-red-300" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="lastName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-white/90 font-medium">
                              {currentLanguage === 'it' ? 'Cognome' : 'Last Name'}
                            </FormLabel>
                            <FormControl>
                              <Input 
                                placeholder={currentLanguage === 'it' ? 'Rossi' : 'Doe'} 
                                {...field} 
                                className="bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-emerald-400/50 focus:ring-emerald-400/20 h-12 rounded-xl backdrop-blur-sm"
                                data-testid="input-last-name"
                              />
                            </FormControl>
                            <FormMessage className="text-red-300" />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="codiceFiscale"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-white/90 font-medium">Codice Fiscale</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="RSSMRA80A01H501X" 
                              maxLength={16}
                              {...field}
                              onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                              className="bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-emerald-400/50 focus:ring-emerald-400/20 h-12 rounded-xl backdrop-blur-sm font-mono tracking-wider"
                              data-testid="input-codice-fiscale"
                            />
                          </FormControl>
                          <FormMessage className="text-red-300" />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="phoneNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-white/90 font-medium">
                              {currentLanguage === 'it' ? 'Telefono' : 'Phone'}
                            </FormLabel>
                            <FormControl>
                              <Input 
                                placeholder="+39 333 1234567" 
                                {...field} 
                                className="bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-emerald-400/50 focus:ring-emerald-400/20 h-12 rounded-xl backdrop-blur-sm"
                                data-testid="input-phone"
                              />
                            </FormControl>
                            <FormMessage className="text-red-300" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-white/90 font-medium">Email</FormLabel>
                            <FormControl>
                              <Input 
                                type="email"
                                placeholder="mario.rossi@example.com" 
                                {...field} 
                                className="bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-emerald-400/50 focus:ring-emerald-400/20 h-12 rounded-xl backdrop-blur-sm"
                                data-testid="input-email"
                              />
                            </FormControl>
                            <FormMessage className="text-red-300" />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-white/90 font-medium">Password</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input 
                                  type={showPassword ? "text" : "password"}
                                  placeholder="••••••••" 
                                  {...field} 
                                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-emerald-400/50 focus:ring-emerald-400/20 h-12 rounded-xl backdrop-blur-sm pr-12"
                                  data-testid="input-password"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="absolute right-0 top-0 h-full px-4 text-white/60 hover:text-white hover:bg-transparent"
                                  onClick={() => setShowPassword(!showPassword)}
                                >
                                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                </Button>
                              </div>
                            </FormControl>
                            <FormMessage className="text-red-300" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="confirmPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-white/90 font-medium">
                              {currentLanguage === 'it' ? 'Conferma Password' : 'Confirm Password'}
                            </FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input 
                                  type={showConfirmPassword ? "text" : "password"}
                                  placeholder="••••••••" 
                                  {...field} 
                                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-emerald-400/50 focus:ring-emerald-400/20 h-12 rounded-xl backdrop-blur-sm pr-12"
                                  data-testid="input-confirm-password"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="absolute right-0 top-0 h-full px-4 text-white/60 hover:text-white hover:bg-transparent"
                                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                >
                                  {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                </Button>
                              </div>
                            </FormControl>
                            <FormMessage className="text-red-300" />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="role"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-white/90 font-medium">
                            {currentLanguage === 'it' ? 'Ruolo' : 'Role'}
                          </FormLabel>
                          <FormControl>
                            <RadioGroup
                              onValueChange={field.onChange}
                              defaultValue={field.value}
                              className="flex gap-6 pt-2"
                            >
                              <div className="flex items-center space-x-3 bg-white/10 rounded-xl px-5 py-3 border border-white/20 backdrop-blur-sm cursor-pointer hover:bg-white/15 transition-colors">
                                <RadioGroupItem 
                                  value="certification_manager" 
                                  id="manager" 
                                  className="border-white/40 text-emerald-400"
                                  data-testid="radio-manager" 
                                />
                                <Label htmlFor="manager" className="cursor-pointer text-white font-medium">
                                  Manager
                                </Label>
                              </div>
                              <div className="flex items-center space-x-3 bg-white/10 rounded-xl px-5 py-3 border border-white/20 backdrop-blur-sm cursor-pointer hover:bg-white/15 transition-colors">
                                <RadioGroupItem 
                                  value="certification_inspector" 
                                  id="inspector" 
                                  className="border-white/40 text-emerald-400"
                                  data-testid="radio-inspector" 
                                />
                                <Label htmlFor="inspector" className="cursor-pointer text-white font-medium">
                                  {currentLanguage === 'it' ? 'Ispettore' : 'Inspector'}
                                </Label>
                              </div>
                            </RadioGroup>
                          </FormControl>
                          <FormMessage className="text-red-300" />
                        </FormItem>
                      )}
                    />

                    <div className="pt-4">
                      <Button 
                        type="submit" 
                        className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white border-0 h-14 rounded-xl font-semibold text-lg transition-all duration-200"
                        disabled={createAccountMutation.isPending}
                        data-testid="button-create-account"
                      >
                        {createAccountMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            {currentLanguage === 'it' ? 'Creazione in corso...' : 'Creating...'}
                          </>
                        ) : (
                          <>
                            <UserPlus className="mr-2 h-5 w-5" />
                            {currentLanguage === 'it' ? 'Crea Account' : 'Create Account'}
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </Form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
