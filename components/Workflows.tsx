import React, { useState } from 'react';
import type { Workflow, Prospect, WorkflowStep, ActionStep, ConditionStep, WorkflowStepAction } from '../types';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from './ui/Card';
import { GitFork, PlusCircle, Edit, Trash2, Zap, Mail, List, Clock, Sparkles, Send, GitBranch, Check, X } from 'lucide-react';
import { usePermissions } from '../contexts/PermissionContext';
import { useToasts } from '../contexts/ToastContext';

const stepIcons: { [key: string]: React.ElementType } = {
  sendAIEmail: Sparkles,
  sendTemplate: Mail,
  createTask: List,
  wait: Clock,
  condition: GitBranch,
};

const getActionDescription = (action: WorkflowStepAction): string => {
  switch (action.type) {
    case 'sendAIEmail': return `Send AI Email: "${action.purpose}" (Tone: ${action.tone})`;
    case 'sendTemplate': return `Send Email Template ID: ${action.templateId}`;
    case 'createTask': return `Create Task: "${action.taskDescription}"`;
    case 'wait': return `Wait for ${action.days} day(s)`;
    default: return 'Unknown Action';
  }
};

const RecursiveStepView: React.FC<{ steps: WorkflowStep[] }> = ({ steps }) => {
  if (!steps || steps.length === 0) {
    return (
        <ol className="relative border-l border-dashed border-slate-200 dark:border-slate-700 ml-3">
            <li className="ml-6 pb-2">
                 <span className="absolute flex items-center justify-center w-6 h-6 bg-slate-100 dark:bg-slate-700 rounded-full -left-3 ring-8 ring-white dark:ring-slate-900">
                    <div className="w-2 h-2 bg-slate-400 rounded-full"></div>
                </span>
                <p className="text-sm italic text-slate-500 pt-1">Path ends</p>
            </li>
        </ol>
    );
  }

  return (
    <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-3">
      {steps.map((step) => {
        if (step.type === 'action') {
          const actionStep = step as ActionStep;
          const Icon = stepIcons[actionStep.action.type];
          return (
            <li key={actionStep.id} className="mb-6 ml-6">
              <span className="absolute flex items-center justify-center w-6 h-6 bg-blue-100 rounded-full -left-3 ring-8 ring-white dark:ring-slate-900 dark:bg-blue-900">
                {Icon && <Icon className="w-4 h-4 text-blue-800 dark:text-blue-300" />}
              </span>
              <p className="text-sm font-normal text-slate-600 dark:text-slate-400 pt-1">
                {getActionDescription(actionStep.action)}
              </p>
            </li>
          );
        }

        if (step.type === 'condition') {
          const conditionStep = step as ConditionStep;
          const Icon = stepIcons.condition;
          return (
            <li key={conditionStep.id} className="mb-6 ml-6">
              <span className="absolute flex items-center justify-center w-6 h-6 bg-purple-100 rounded-full -left-3 ring-8 ring-white dark:ring-slate-900 dark:bg-purple-900">
                {Icon && <Icon className="w-4 h-4 text-purple-800 dark:text-purple-300" />}
              </span>
              <p className="text-sm font-semibold text-purple-700 dark:text-purple-300 mb-2 pt-1">
                {conditionStep.condition.description}
              </p>
              
              <div className="flex flex-col md:flex-row gap-4">
                {/* IF Path */}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2 p-2 bg-green-50 dark:bg-green-900/20 rounded-md border-l-4 border-green-500">
                    <Check className="h-5 w-5 text-green-600 dark:text-green-400" />
                    <h4 className="font-semibold text-green-700 dark:text-green-300">If Yes</h4>
                  </div>
                  <RecursiveStepView steps={conditionStep.ifPath} />
                </div>
                {/* ELSE Path */}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2 p-2 bg-red-50 dark:bg-red-900/20 rounded-md border-l-4 border-red-500">
                    <X className="h-5 w-5 text-red-600 dark:text-red-400" />
                    <h4 className="font-semibold text-red-700 dark:text-red-300">If No</h4>
                  </div>
                  <RecursiveStepView steps={conditionStep.elsePath} />
                </div>
              </div>
            </li>
          );
        }
        return null;
      })}
    </ol>
  );
};


const WorkflowsView: React.FC<{
    workflows: Workflow[];
    setWorkflows: React.Dispatch<React.SetStateAction<Workflow[]>>;
    prospects: Prospect[];
}> = ({ workflows, setWorkflows }) => {
    const { create: canCreate, edit: canEdit, delete: canDelete } = usePermissions('Workflows');
    const { addToast } = useToasts();

    const handleCreateWorkflow = () => {
        addToast("Creating new workflows is not yet implemented.", "info");
    };

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-slate-100">Workflows</h1>
                    <p className="mt-1 text-gray-600 dark:text-slate-400">Automate your sales process with intelligent, trigger-based workflows.</p>
                </div>
                <button
                    onClick={handleCreateWorkflow}
                    disabled={!canCreate}
                    className="bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors flex items-center shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <PlusCircle className="h-5 w-5 mr-2" />
                    New Workflow
                </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {workflows.map(workflow => (
                    <Card key={workflow.id} className="flex flex-col">
                        <CardHeader>
                            <div className="flex justify-between items-start">
                                <div>
                                    <CardTitle>{workflow.name}</CardTitle>
                                    <CardDescription className="mt-1 flex items-center gap-2">
                                        <Zap className="h-4 w-4 text-yellow-500" />
                                        <span>Trigger: Prospect status becomes <strong>{workflow.trigger.status}</strong></span>
                                    </CardDescription>
                                </div>
                                <div className="flex items-center gap-1">
                                    {canEdit && <button className="p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500"><Edit className="h-4 w-4" /></button>}
                                    {canDelete && <button className="p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-red-500"><Trash2 className="h-4 w-4" /></button>}
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="flex-grow">
                            <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-3">Sequence:</p>
                            <RecursiveStepView steps={workflow.steps} />
                            <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-3">
                                 <li className="ml-6">
                                     <span className="absolute flex items-center justify-center w-6 h-6 bg-green-100 rounded-full -left-3 ring-8 ring-white dark:ring-slate-900 dark:bg-green-900">
                                        <Send className="w-3 h-3 text-green-800 dark:text-green-300" />
                                    </span>
                                    <p className="text-sm font-semibold text-green-700 dark:text-green-300 pt-1">End of Workflow</p>
                                </li>
                            </ol>
                        </CardContent>
                        <CardFooter>
                            <p className="text-xs text-slate-500">{workflow.steps.length} top-level steps</p>
                        </CardFooter>
                    </Card>
                ))}
            </div>
        </div>
    );
};

export default WorkflowsView;