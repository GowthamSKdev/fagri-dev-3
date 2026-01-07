import { useState, useMemo } from 'react';
import { Layout } from '@/components/Layout';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { CheckSquare, Plus, Clock, AlertCircle, FileText, Upload, Calendar, CalendarDays, List, Search, ChevronDown, ChevronUp, Pencil } from 'lucide-react';
import { CreateTaskModal } from '@/components/CreateTaskModal';
import { EditTaskModal } from '@/components/EditTaskModal';
import { TaskCalendar } from '@/components/TaskCalendar';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import type { Task, InsertTask } from '@shared/schema';

export function ToDoList() {
  const { t, currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  // Fetch tasks from API with proper typing
  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ['/api/tasks'],
    retry: false,
  });

  // Create task mutation
  const createTaskMutation = useMutation({
    mutationFn: async (taskData: InsertTask) => {
      return apiRequest('POST', '/api/tasks', taskData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tasks'] });
      setShowCreateModal(false);
      toast({
        title: 'Task Created',
        description: 'Your task has been created successfully.',
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: 'Failed to create task. Please try again.',
        variant: 'destructive',
      });
    },
  });

  // Complete task mutation
  const completeTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      return apiRequest('POST', `/api/tasks/${taskId}/complete`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tasks'] });
      toast({
        title: currentLanguage === 'it' ? 'Attività Completata' : 'Task Completed',
        description: currentLanguage === 'it' ? 'Attività contrassegnata come completata' : 'Task marked as completed.',
      });
    },
  });

  // Update task mutation
  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, taskData }: { taskId: number; taskData: any }) => {
      return apiRequest('PATCH', `/api/tasks/${taskId}`, taskData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tasks'] });
      setShowEditModal(false);
      setSelectedTask(null);
      toast({
        title: currentLanguage === 'it' ? 'Attività Aggiornata' : 'Task Updated',
        description: currentLanguage === 'it' ? 'Le modifiche sono state salvate' : 'Changes saved successfully',
      });
    },
  });

  // Delete task mutation
  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      return apiRequest('DELETE', `/api/tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tasks'] });
      setShowEditModal(false);
      setSelectedTask(null);
      toast({
        title: currentLanguage === 'it' ? 'Attività Eliminata' : 'Task Deleted',
        description: currentLanguage === 'it' ? 'L\'attività è stata eliminata' : 'Task has been deleted',
      });
    },
  });

  // Helper functions
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'document_upload': return Upload;
      case 'report': return FileText;
      case 'meeting': return Calendar;
      case 'review': return CheckSquare;
      default: return FileText;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'document_upload': return 'Document Upload';
      case 'report': return 'Report';
      case 'meeting': return 'Meeting';
      case 'review': return 'Review';
      default: return 'General';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-100 text-red-800 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low': return 'bg-blue-100 text-blue-800 border-blue-300';
      default: return 'bg-slate-100 text-slate-800 border-slate-300';
    }
  };

  const getPriorityBadgeColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-500 hover:bg-red-600';
      case 'high': return 'bg-orange-500 hover:bg-orange-600';
      case 'medium': return 'bg-yellow-500 hover:bg-yellow-600';
      case 'low': return 'bg-blue-500 hover:bg-blue-600';
      default: return 'bg-slate-500 hover:bg-slate-600';
    }
  };

  const isOverdue = (dueDate: Date | string | null) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  const formatDueDate = (dueDate: Date | string | null) => {
    if (!dueDate) return 'No due date';
    const date = new Date(dueDate);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return `Overdue by ${Math.abs(diffDays)} days`;
    if (diffDays === 0) return 'Due today';
    if (diffDays === 1) return 'Due tomorrow';
    return `Due in ${diffDays} days`;
  };

  const formatDueTime = (dueDate: Date | string | null) => {
    if (!dueDate) return '';
    const date = new Date(dueDate);
    return date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  };

  const handleCompleteTask = (taskId: string) => {
    completeTaskMutation.mutate(taskId);
  };

  const handleCreateTask = (taskData: InsertTask) => {
    createTaskMutation.mutate(taskData);
  };

  const handleUpdateTask = (taskId: number, taskData: any) => {
    updateTaskMutation.mutate({ taskId, taskData });
  };

  const handleDeleteTask = (taskId: number) => {
    deleteTaskMutation.mutate(taskId);
  };

  const handleEditClick = (task: Task) => {
    setSelectedTask(task);
    setShowEditModal(true);
  };

  const toggleSection = (section: string) => {
    setCollapsedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  // Smart task grouping with memoization
  const { todayTasks, tomorrowTasks, thisWeekTasks, laterTasks, overdueTasks, completedTasks } = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const endOfWeek = new Date(today);
    endOfWeek.setDate(endOfWeek.getDate() + (7 - endOfWeek.getDay()));

    // Apply filters
    let filteredTasks = tasks.filter(task => {
      const matchesSearch = !searchTerm || 
        task.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesPriority = !priorityFilter || task.priority === priorityFilter;
      const matchesType = !typeFilter || task.type === typeFilter;
      return matchesSearch && matchesPriority && matchesType;
    });

    const todayTasks = filteredTasks.filter(task => {
      if (task.status === 'completed' || !task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return dueDate >= today && dueDate < tomorrow;
    });

    const tomorrowTasks = filteredTasks.filter(task => {
      if (task.status === 'completed' || !task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      const dayAfterTomorrow = new Date(tomorrow);
      dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 1);
      return dueDate >= tomorrow && dueDate < dayAfterTomorrow;
    });

    const thisWeekTasks = filteredTasks.filter(task => {
      if (task.status === 'completed' || !task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      const dayAfterTomorrow = new Date(tomorrow);
      dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 1);
      return dueDate >= dayAfterTomorrow && dueDate <= endOfWeek;
    });

    const laterTasks = filteredTasks.filter(task => {
      if (task.status === 'completed' || !task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return dueDate > endOfWeek;
    });

    const overdueTasks = filteredTasks.filter(task => {
      if (task.status === 'completed' || !task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return dueDate < today;
    });

    const completedTasks = filteredTasks.filter(task => task.status === 'completed');

    return { todayTasks, tomorrowTasks, thisWeekTasks, laterTasks, overdueTasks, completedTasks };
  }, [tasks, searchTerm, priorityFilter, typeFilter]);

  const activeTasks = tasks.filter(task => task.status !== 'completed');
  const urgentTasks = activeTasks.filter(task => 
    task.priority === 'urgent' || task.priority === 'high'
  );

  // Flat Task Card Component
  const TaskCard = ({ task }: { task: Task }) => {
    const TypeIcon = getTypeIcon(task.type || 'general');
    const overdue = isOverdue(task.dueDate);
    const urgent = task.priority === 'urgent' || task.priority === 'high';
    
    return (
      <div 
        className={`bg-white border-l-2 border-slate-200 hover:border-slate-300 shadow-sm hover:shadow transition-all p-3 ${
          overdue ? 'border-l-red-500' : urgent ? 'border-l-orange-500' : ''
        }`}
        data-testid={`task-card-${task.id}`}
      >
        <div className="flex items-start space-x-3">
          <Checkbox 
            checked={task.status === 'completed'}
            onCheckedChange={() => handleCompleteTask(task.id)}
            className="mt-0.5"
            data-testid={`checkbox-task-${task.id}`}
          />
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-slate-900 text-sm">{task.title}</h3>
                {task.description && (
                  <p className="text-xs text-slate-600 mt-1 line-clamp-1">{task.description}</p>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {task.dueDate && (
                  <span className={`text-xs ${overdue ? 'text-red-600 font-medium' : 'text-slate-600'}`}>
                    {formatDueTime(task.dueDate)}
                  </span>
                )}
                {task.priority && task.priority !== 'medium' && (
                  <span className={`text-xs px-2 py-0.5 rounded ${
                    task.priority === 'urgent' ? 'bg-red-50 text-red-700' :
                    task.priority === 'high' ? 'bg-orange-50 text-orange-700' :
                    'bg-slate-50 text-slate-700'
                  }`}>
                    {task.priority}
                  </span>
                )}
                <button
                  onClick={() => handleEditClick(task)}
                  className="p-1 hover:bg-slate-100 rounded transition-colors"
                  data-testid={`button-edit-task-${task.id}`}
                  title={currentLanguage === 'it' ? 'Modifica' : 'Edit'}
                >
                  <Pencil className="w-3.5 h-3.5 text-slate-500" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Minimal Section Component
  const TaskSection = ({ 
    title, 
    tasks, 
    sectionKey 
  }: { 
    title: string; 
    tasks: Task[]; 
    sectionKey: string;
  }) => {
    if (tasks.length === 0) return null;
    
    const isCollapsed = collapsedSections[sectionKey];
    
    return (
      <div className="space-y-2">
        <button
          onClick={() => toggleSection(sectionKey)}
          className="w-full flex items-center justify-between py-2 border-b hover:bg-slate-50 transition-colors"
          data-testid={`section-toggle-${sectionKey}`}
        >
          <div className="flex items-center space-x-2">
            <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wide">{title}</h2>
            <span className="text-xs text-slate-500">({tasks.length})</span>
          </div>
          {isCollapsed ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
        </button>
        
        {!isCollapsed && (
          <div className="space-y-1">
            {tasks.map(task => <TaskCard key={task.id} task={task} />)}
          </div>
        )}
      </div>
    );
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Compact Professional Header */}
        <div className="flex justify-between items-center border-b pb-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              {currentLanguage === 'it' ? 'Gestione Attività' : 'Task Management'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {currentLanguage === 'it' ? 'Organizza e monitora il tuo lavoro in modo efficiente' : 'Organize and track your work efficiently'}
            </p>
          </div>
          <Button 
            onClick={() => setShowCreateModal(true)}
            className="bg-emerald-600 hover:bg-emerald-700"
            data-testid="button-create-task"
          >
            <Plus className="w-4 h-4 mr-2" />
            {currentLanguage === 'it' ? 'Nuova Attività' : 'New Task'}
          </Button>
        </div>

        {/* Compact KPI Strip */}
        <Card className="bg-slate-50 border shadow-sm">
          <CardContent className="p-4">
            <div className="grid grid-cols-4 gap-4">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-blue-100 rounded flex items-center justify-center">
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-slate-600">
                    {currentLanguage === 'it' ? 'Attive' : 'Active'}
                  </p>
                  <p className="text-lg font-semibold text-slate-900">{activeTasks.length}</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-orange-100 rounded flex items-center justify-center">
                  <AlertCircle className="w-4 h-4 text-orange-600" />
                </div>
                <div>
                  <p className="text-xs text-slate-600">
                    {currentLanguage === 'it' ? 'Urgenti' : 'Urgent'}
                  </p>
                  <p className="text-lg font-semibold text-slate-900">{urgentTasks.length}</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-red-100 rounded flex items-center justify-center">
                  <Clock className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <p className="text-xs text-slate-600">
                    {currentLanguage === 'it' ? 'Scadute' : 'Overdue'}
                  </p>
                  <p className="text-lg font-semibold text-slate-900">{overdueTasks.length}</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-emerald-100 rounded flex items-center justify-center">
                  <CheckSquare className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-slate-600">
                    {currentLanguage === 'it' ? 'Completate' : 'Completed'}
                  </p>
                  <p className="text-lg font-semibold text-slate-900">{completedTasks.length}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Inline Search & Filter Toolbar */}
        <div className="flex items-center space-x-3 border-b pb-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <Input
              placeholder={currentLanguage === 'it' ? 'Cerca attività...' : 'Search tasks...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 text-sm"
              data-testid="input-search-tasks"
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={priorityFilter === 'urgent' ? 'default' : 'outline'}
              onClick={() => setPriorityFilter(priorityFilter === 'urgent' ? null : 'urgent')}
              className={priorityFilter === 'urgent' ? 'bg-red-600 hover:bg-red-700' : ''}
              data-testid="filter-urgent"
            >
              {currentLanguage === 'it' ? 'Urgente' : 'Urgent'}
            </Button>
            <Button
              size="sm"
              variant={priorityFilter === 'high' ? 'default' : 'outline'}
              onClick={() => setPriorityFilter(priorityFilter === 'high' ? null : 'high')}
              className={priorityFilter === 'high' ? 'bg-orange-600 hover:bg-orange-700' : ''}
              data-testid="filter-high"
            >
              {currentLanguage === 'it' ? 'Alta' : 'High'}
            </Button>
            {(searchTerm || priorityFilter || typeFilter) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearchTerm('');
                  setPriorityFilter(null);
                  setTypeFilter(null);
                }}
                data-testid="button-clear-filters"
              >
                {currentLanguage === 'it' ? 'Cancella' : 'Clear'}
              </Button>
            )}
          </div>
        </div>

        {/* Task Management Tabs */}
        <Tabs defaultValue="list" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="list" className="flex items-center gap-2 text-sm">
              <List className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Lista Attività' : 'Task List'}
            </TabsTrigger>
            <TabsTrigger value="calendar" className="flex items-center gap-2 text-sm">
              <CalendarDays className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Vista Calendario' : 'Calendar View'}
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="list" className="space-y-4 mt-4">
            {/* Overdue Tasks */}
            <TaskSection
              title={currentLanguage === 'it' ? 'Scadute' : 'Overdue'}
              tasks={overdueTasks}
              sectionKey="overdue"
            />

            {/* Today Tasks */}
            <TaskSection
              title={currentLanguage === 'it' ? 'Oggi' : 'Today'}
              tasks={todayTasks}
              sectionKey="today"
            />

            {/* Tomorrow Tasks */}
            <TaskSection
              title={currentLanguage === 'it' ? 'Domani' : 'Tomorrow'}
              tasks={tomorrowTasks}
              sectionKey="tomorrow"
            />

            {/* This Week Tasks */}
            <TaskSection
              title={currentLanguage === 'it' ? 'Questa Settimana' : 'This Week'}
              tasks={thisWeekTasks}
              sectionKey="thisWeek"
            />

            {/* Later Tasks */}
            <TaskSection
              title={currentLanguage === 'it' ? 'Più Tardi' : 'Later'}
              tasks={laterTasks}
              sectionKey="later"
            />

            {/* Completed Tasks */}
            {completedTasks.length > 0 && (
              <TaskSection
                title={currentLanguage === 'it' ? 'Completate' : 'Completed'}
                tasks={completedTasks}
                sectionKey="completed"
              />
            )}

            {/* Empty State */}
            {tasks.length === 0 && !isLoading && (
              <div className="bg-slate-50 border border-slate-200 rounded p-8 text-center">
                <CheckSquare className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                <h3 className="text-sm font-medium text-slate-900 mb-2">
                  {currentLanguage === 'it' ? 'Nessuna attività' : 'No tasks yet'}
                </h3>
                <p className="text-xs text-slate-600 mb-4">
                  {currentLanguage === 'it' ? 'Crea la tua prima attività per iniziare' : 'Create your first task to get started'}
                </p>
                <Button 
                  onClick={() => setShowCreateModal(true)}
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700"
                  data-testid="button-create-first-task"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  {currentLanguage === 'it' ? 'Crea Attività' : 'Create Task'}
                </Button>
              </div>
            )}

            {/* Loading State */}
            {isLoading && (
              <div className="bg-slate-50 border border-slate-200 rounded p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto mb-3"></div>
                <p className="text-xs text-slate-600">
                  {currentLanguage === 'it' ? 'Caricamento attività...' : 'Loading tasks...'}
                </p>
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="calendar">
            <TaskCalendar 
              tasks={tasks} 
              onTaskClick={(task) => handleEditClick(task)} 
            />
          </TabsContent>
        </Tabs>
        
        {/* Create Task Modal */}
        <CreateTaskModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateTask}
        />

        {/* Edit Task Modal */}
        <EditTaskModal
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setSelectedTask(null);
          }}
          onSubmit={handleUpdateTask}
          onDelete={handleDeleteTask}
          task={selectedTask}
        />
      </div>
    </Layout>
  );
}