import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Shield, Link, Key, User, Phone, FileText, UserCog } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

// Generate Digital Fingerprint ID in FAGRI-DF-YYYY-MM-XXXXXXXX format
function generateDigitalFingerprintId(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const randomPart = Math.random().toString(36).substr(2, 8).toUpperCase();
  return `FAGRI-DF-${year}-${month}-${randomPart}`;
}

const employeeAccountSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  position: z.string().min(1, "Position is required"),
  phoneNumber: z.string().min(1, "Phone number is required"),
  codiceFiscale: z.string()
    .min(16, "Codice Fiscale must be 16 characters")
    .max(16, "Codice Fiscale must be 16 characters")
    .regex(/^[A-Z0-9]+$/, "Codice Fiscale must contain only uppercase letters and numbers"),
  assignedRegion: z.string().min(1, "Region is required").default("Switzerland"),
  role: z.enum(["admin", "certification_director", "certification_team", "project_manager", "team"], {
    required_error: "Role is required"
  }),
});

type EmployeeAccountForm = z.infer<typeof employeeAccountSchema>;

interface EmployeeAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function EmployeeAccountModal({ isOpen, onClose }: EmployeeAccountModalProps) {
  const { toast } = useToast();
  const { t, currentLanguage } = useLanguage();
  const queryClient = useQueryClient();
  const [generatedIdKey, setGeneratedIdKey] = useState<string>("");

  const form = useForm<EmployeeAccountForm>({
    resolver: zodResolver(employeeAccountSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phoneNumber: "",
      position: "",
      codiceFiscale: "",
      assignedRegion: "",
      role: undefined,
    },
  });

  const createEmployeeMutation = useMutation({
    mutationFn: async (data: EmployeeAccountForm) => {
      const response = await fetch('/api/admin/employees/create-direct', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
        credentials: 'include' // Include cookies for session
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `Failed to create employee: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      return result.employee;
    },
    onSuccess: (data) => {
      toast({
        title: currentLanguage === 'it' ? "Account Creato con Successo" : "Account Created Successfully",
        description: currentLanguage === 'it' ? `Dipendente ${data.firstName} ${data.lastName} creato con successo! Login: ${data.email} / Password: fagri123` : `Employee ${data.firstName} ${data.lastName} created successfully! Login: ${data.email} / Password: fagri123`,
      });
      
      // Log the activity
      console.log("Activity logged:", {
        action: "created_employee_account",
        digitalFingerprintId: data.digitalFingerprintId,
        description: `Created account for ${data.firstName} ${data.lastName} (${data.role})`,
        entityType: "employee_account",
        timestamp: new Date().toISOString(),
      });
      
      queryClient.invalidateQueries({ queryKey: ["/api/admin/employees"] });
      form.reset();
      setGeneratedIdKey("");
      onClose();
    },
    onError: (error: Error) => {
      console.error('❌ Error creating employee:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to create employee account.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EmployeeAccountForm) => {
    console.log('🚀 Form submitted with data:', data);
    console.log('🔄 Starting mutation...');
    createEmployeeMutation.mutate(data);
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'certification_director': return currentLanguage === 'it' ? 'Direttore Certificazione' : 'Certification Director';
      case 'certification_team': return currentLanguage === 'it' ? 'Team Certificazione' : 'Certification Team';
      case 'certification_manager': return t('certificationManager');
      case 'team_manager': return t('directorsAccount');
      case 'project_manager': return t('projectManager');
      case 'admin': return t('admin');
      case 'team': return t('teamMember');
      default: return role;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto bg-white border shadow-lg rounded-lg">
        <DialogHeader className="pb-6 border-b border-slate-200 p-6">
          <DialogTitle className="text-2xl font-semibold text-slate-900">
            Create New Employee Account
          </DialogTitle>
          <DialogDescription className="text-slate-600 mt-2">
            Add a new team member with secure access credentials
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 p-6">
            {/* Personal Information Section */}
            <div className="space-y-4">
              <div className="pb-2 border-b border-slate-200">
                <h3 className="text-lg font-semibold text-slate-900">Personal Information</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">{t('firstName')} *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., Mario" 
                          {...field} 
                          className="border-slate-300 focus:border-blue-500 focus:ring-blue-200 bg-white hover:border-slate-400 transition-colors"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">{t('lastName')} *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., Rossi" 
                          {...field} 
                          className="border-slate-300 focus:border-blue-500 focus:ring-blue-200 bg-white hover:border-slate-400 transition-colors"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Contact Information Section */}
            <div className="space-y-4">
              <div className="pb-2 border-b border-slate-200">
                <h3 className="text-lg font-semibold text-slate-900">Contact Information</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">{t('email')} *</FormLabel>
                      <FormControl>
                        <Input 
                          type="email" 
                          placeholder="mario.rossi@fagri.digital" 
                          {...field} 
                          className="border-slate-300 focus:border-blue-500 focus:ring-blue-200 bg-white hover:border-slate-400 transition-colors"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phoneNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">{t('phoneNumber')} *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="+39 123 456 7890" 
                          {...field} 
                          className="border-slate-300 focus:border-blue-500 focus:ring-blue-200 bg-white hover:border-slate-400 transition-colors"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

              </div>
            </div>

            {/* Professional Details Section */}
            <div className="space-y-4">
              <div className="pb-2 border-b border-slate-200">
                <h3 className="text-lg font-semibold text-slate-900">Professional Details</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="position"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Firma/Team *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="z.B. FAGRI Digital, CO2 Team, Zertifizierungs-Team" 
                          {...field} 
                          className="border-slate-300 focus:border-blue-500 focus:ring-blue-200 bg-white hover:border-slate-400 transition-colors"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assignedRegion"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Italienische Region *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="border-slate-300 focus:border-blue-500 focus:ring-blue-200 bg-white hover:border-slate-400 transition-colors">
                            <SelectValue placeholder="Wähle italienische Region" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="max-h-60 overflow-y-auto">
                          <SelectItem value="Abruzzo">Abruzzo</SelectItem>
                          <SelectItem value="Basilicata">Basilicata</SelectItem>
                          <SelectItem value="Calabria">Calabria</SelectItem>
                          <SelectItem value="Campania">Campania</SelectItem>
                          <SelectItem value="Emilia-Romagna">Emilia-Romagna</SelectItem>
                          <SelectItem value="Friuli-Venezia Giulia">Friuli-Venezia Giulia</SelectItem>
                          <SelectItem value="Lazio">Lazio</SelectItem>
                          <SelectItem value="Liguria">Liguria</SelectItem>
                          <SelectItem value="Lombardia">Lombardia</SelectItem>
                          <SelectItem value="Marche">Marche</SelectItem>
                          <SelectItem value="Molise">Molise</SelectItem>
                          <SelectItem value="Piemonte">Piemonte</SelectItem>
                          <SelectItem value="Puglia">Puglia</SelectItem>
                          <SelectItem value="Sardegna">Sardegna</SelectItem>
                          <SelectItem value="Sicilia">Sicilia</SelectItem>
                          <SelectItem value="Toscana">Toscana</SelectItem>
                          <SelectItem value="Trentino-Alto Adige">Trentino-Alto Adige</SelectItem>
                          <SelectItem value="Umbria">Umbria</SelectItem>
                          <SelectItem value="Valle d'Aosta">Valle d'Aosta</SelectItem>
                          <SelectItem value="Veneto">Veneto</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div>
                <FormField
                  control={form.control}
                  name="codiceFiscale"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">{t('codiceFiscale')} *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="RSSMRA85M01H501Z" 
                          maxLength={16}
                          {...field}
                          onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                          className="border-slate-300 focus:border-blue-500 focus:ring-blue-200 bg-white hover:border-slate-400 transition-colors font-mono text-sm"
                        />
                      </FormControl>
                      <FormMessage />
                      <p className="text-xs text-slate-600 mt-1">16-character Italian fiscal code</p>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Role & Permissions Section */}
            <div className="space-y-4">
              <div className="pb-2 border-b border-slate-200">
                <h3 className="text-lg font-semibold text-slate-900">Role Permissions</h3>
              </div>
              <div>
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">{t('role')} *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="border-slate-300 focus:border-blue-500 focus:ring-blue-200 bg-white hover:border-slate-400 transition-colors">
                            <SelectValue placeholder={t('selectRole')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="admin">{t('admin')}</SelectItem>
                          <SelectItem value="certification_director">{currentLanguage === 'it' ? 'Direttore Certificazione' : 'Certification Director'}</SelectItem>
                          <SelectItem value="certification_team">{currentLanguage === 'it' ? 'Team Certificazione' : 'Certification Team'}</SelectItem>
                          <SelectItem value="team_manager">{t('directorsAccount')}</SelectItem>
                          <SelectItem value="project_manager">{t('projectManager')}</SelectItem>
                          <SelectItem value="team">{t('teamMember')}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="flex space-x-4 pt-6 border-t border-slate-200">
              <Button 
                type="button" 
                variant="outline" 
                className="flex-1 border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors" 
                onClick={onClose}
                disabled={createEmployeeMutation.isPending}
              >
                {t('cancel')}
              </Button>
              <Button 
                type="submit" 
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white shadow-sm hover:shadow-md transition-all duration-200" 
                disabled={createEmployeeMutation.isPending}
              >
                {createEmployeeMutation.isPending ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    <span className="font-medium">{currentLanguage === 'it' ? 'Creazione in corso...' : 'Creating...'}</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center">
                    <User className="h-4 w-4 mr-2" />
                    <span className="font-medium">{t('createTeamMember')}</span>
                  </div>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}