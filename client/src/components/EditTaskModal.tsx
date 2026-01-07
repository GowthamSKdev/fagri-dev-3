import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Flag, Trash2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Task } from '@shared/schema';

interface EditTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (taskId: any, taskData: any) => void;
  onDelete?: (taskId: any) => void;
  task: Task | null;
}

export function EditTaskModal({ isOpen, onClose, onSubmit, onDelete, task }: EditTaskModalProps) {
  const { currentLanguage } = useLanguage();
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'general',
    priority: 'medium',
    status: 'pending',
    dueDate: '',
    estimatedHours: '',
  });

  useEffect(() => {
    if (task) {
      const dueDateValue = task.dueDate 
        ? new Date(task.dueDate).toISOString().slice(0, 16)
        : '';
      
      setFormData({
        title: task.title || '',
        description: task.description || '',
        type: task.type || 'general',
        priority: task.priority || 'medium',
        status: task.status || 'pending',
        dueDate: dueDateValue,
        estimatedHours: task.estimatedHours?.toString() || '',
      });
    }
  }, [task]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    
    const taskData = {
      ...formData,
      dueDate: formData.dueDate ? new Date(formData.dueDate) : null,
      estimatedHours: formData.estimatedHours ? parseFloat(formData.estimatedHours) : null,
    };
    
    onSubmit(task.id, taskData);
    onClose();
  };

  const handleDelete = () => {
    if (!task || !onDelete) return;
    if (confirm(currentLanguage === 'it' 
      ? 'Sei sicuro di voler eliminare questa attività?' 
      : 'Are you sure you want to delete this task?')) {
      onDelete(task.id);
      onClose();
    }
  };

  const taskTypes = [
    { 
      value: 'general', 
      label: currentLanguage === 'it' ? 'Attività Generale' : 'General Task'
    },
    { 
      value: 'document_upload', 
      label: currentLanguage === 'it' ? 'Caricamento Documento' : 'Document Upload'
    },
    { 
      value: 'report', 
      label: currentLanguage === 'it' ? 'Rapporto' : 'Report'
    },
    { 
      value: 'review', 
      label: currentLanguage === 'it' ? 'Revisione' : 'Review'
    },
    { 
      value: 'meeting', 
      label: currentLanguage === 'it' ? 'Riunione' : 'Meeting'
    },
  ];

  const priorities = [
    { 
      value: 'low', 
      label: currentLanguage === 'it' ? 'Bassa' : 'Low', 
      color: 'text-blue-600' 
    },
    { 
      value: 'medium', 
      label: currentLanguage === 'it' ? 'Media' : 'Medium', 
      color: 'text-yellow-600' 
    },
    { 
      value: 'high', 
      label: currentLanguage === 'it' ? 'Alta' : 'High', 
      color: 'text-orange-600' 
    },
    { 
      value: 'urgent', 
      label: currentLanguage === 'it' ? 'Urgente' : 'Urgent', 
      color: 'text-red-600' 
    },
  ];

  const statuses = [
    {
      value: 'pending',
      label: currentLanguage === 'it' ? 'In Attesa' : 'Pending'
    },
    {
      value: 'in_progress',
      label: currentLanguage === 'it' ? 'In Corso' : 'In Progress'
    },
    {
      value: 'completed',
      label: currentLanguage === 'it' ? 'Completata' : 'Completed'
    },
  ];

  if (!task) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg border shadow-sm">
        <DialogHeader className="border-b pb-3">
          <DialogTitle className="text-base font-semibold text-slate-900">
            {currentLanguage === 'it' ? 'Modifica Attività' : 'Edit Task'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          {/* Task Title */}
          <div className="space-y-1.5">
            <Label htmlFor="title" className="text-xs font-medium text-slate-700">
              {currentLanguage === 'it' ? 'Titolo Attività' : 'Task Title'} *
            </Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder={currentLanguage === 'it' ? 'Inserisci titolo attività...' : 'Enter task title...'}
              required
              className="h-9 text-sm border-slate-300"
            />
          </div>

          {/* Task Description */}
          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-xs font-medium text-slate-700">
              {currentLanguage === 'it' ? 'Descrizione' : 'Description'}
            </Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder={currentLanguage === 'it' ? 'Descrivi i dettagli...' : 'Describe the task details...'}
              rows={3}
              className="text-sm resize-none border-slate-300"
            />
          </div>

          {/* Task Type & Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                {currentLanguage === 'it' ? 'Tipo Attività' : 'Task Type'}
              </Label>
              <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                <SelectTrigger className="h-9 text-sm border-slate-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {taskTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value} className="text-sm">
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                {currentLanguage === 'it' ? 'Priorità' : 'Priority'}
              </Label>
              <Select value={formData.priority} onValueChange={(value) => setFormData({ ...formData, priority: value })}>
                <SelectTrigger className="h-9 text-sm border-slate-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorities.map((priority) => (
                    <SelectItem key={priority.value} value={priority.value}>
                      <div className={`flex items-center gap-2 ${priority.color}`}>
                        <Flag className="w-4 h-4" />
                        <span>{priority.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">
              {currentLanguage === 'it' ? 'Stato' : 'Status'}
            </Label>
            <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
              <SelectTrigger className="h-9 text-sm border-slate-300">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((status) => (
                  <SelectItem key={status.value} value={status.value} className="text-sm">
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Due Date & Estimated Hours */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="dueDate" className="text-xs font-medium text-slate-700">
                {currentLanguage === 'it' ? 'Data Scadenza' : 'Due Date'}
              </Label>
              <Input
                id="dueDate"
                type="datetime-local"
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                className="h-9 text-sm border-slate-300"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="estimatedHours" className="text-xs font-medium text-slate-700">
                {currentLanguage === 'it' ? 'Ore Stimate' : 'Est. Hours'}
              </Label>
              <Input
                id="estimatedHours"
                type="number"
                step="0.5"
                min="0"
                value={formData.estimatedHours}
                onChange={(e) => setFormData({ ...formData, estimatedHours: e.target.value })}
                placeholder="2.5"
                className="h-9 text-sm border-slate-300"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between items-center gap-2 pt-3 border-t">
            {onDelete && (
              <Button 
                type="button" 
                variant="outline" 
                size="sm"
                onClick={handleDelete}
                className="text-sm text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4 mr-1.5" />
                {currentLanguage === 'it' ? 'Elimina' : 'Delete'}
              </Button>
            )}
            <div className="flex gap-2 ml-auto">
              <Button 
                type="button" 
                variant="outline" 
                size="sm"
                onClick={onClose}
                className="text-sm"
              >
                {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
              </Button>
              <Button 
                type="submit" 
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-sm"
                disabled={!formData.title.trim()}
              >
                {currentLanguage === 'it' ? 'Salva Modifiche' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
