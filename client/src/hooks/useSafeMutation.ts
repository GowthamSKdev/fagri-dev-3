/**
 * SAFE MUTATION HOOK - Automatic Cache Invalidation
 * 
 * Prevents cache inconsistency bugs by enforcing cache invalidation contracts.
 * 
 * Usage:
 *   const mutation = useSafeMutation({
 *     mutationFn: (data) => apiRequest('POST', '/api/parcels', data),
 *     invalidateQueries: [
 *       ['/api/carbon-farming-projects', projectId, 'parcels'],
 *       ['/api/carbon-farming-projects', projectId]
 *     ]
 *   });
 */

import { useMutation, UseMutationOptions, QueryKey } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';

interface SafeMutationOptions<TData, TError, TVariables, TContext>
  extends Omit<UseMutationOptions<TData, TError, TVariables, TContext>, 'onSuccess'> {
  /**
   * Query keys to invalidate after successful mutation.
   * Can be exact keys or partial keys for prefix matching.
   */
  invalidateQueries?: QueryKey[];
  
  /**
   * Optional success callback (called after cache invalidation)
   */
  onSuccess?: (data: TData, variables: TVariables, context: TContext | undefined) => void | Promise<void>;
}

export function useSafeMutation<TData = unknown, TError = Error, TVariables = void, TContext = unknown>(
  options: SafeMutationOptions<TData, TError, TVariables, TContext>
) {
  const { invalidateQueries: queryKeys, onSuccess: customOnSuccess, ...mutationOptions } = options;

  return useMutation({
    ...mutationOptions,
    onSuccess: async (data, variables, context) => {
      // Invalidate all specified query keys
      if (queryKeys && queryKeys.length > 0) {
        await Promise.all(
          queryKeys.map(queryKey => 
            queryClient.invalidateQueries({ queryKey })
          )
        );
      }

      // Call custom onSuccess callback after invalidation
      if (customOnSuccess) {
        await customOnSuccess(data, variables, context);
      }
    },
  });
}

/**
 * Cache Invalidation Contracts
 * Define which mutations should invalidate which queries
 */
export const CACHE_CONTRACTS = {
  // Parcel operations
  ADD_PARCELS: (projectId: string) => [
    [`/api/carbon-farming-projects/${projectId}/parcels`],
    [`/api/carbon-farming-projects/${projectId}`],
    ['/api/carbon-farming-projects', projectId, 'parcels'],
    ['/api/carbon-farming-projects', projectId]
  ],
  
  DELETE_PARCEL: (projectId: string) => [
    ['/api/carbon-farming-projects', projectId, 'parcels'],
    ['/api/carbon-farming-projects', projectId, 'parcel-details']
  ],

  // Company operations
  UPDATE_COMPANY: (companyId: string) => [
    [`/api/companies/${companyId}`],
    [`/api/companies/${companyId}/assets`],
    [`/api/companies/${companyId}/setup-progress`],
    ['/api/companies', companyId],
    ['/api/companies', companyId, 'assets']
  ],

  UPDATE_ASSETS: (companyId: string) => [
    [`/api/companies/${companyId}`],
    [`/api/companies/${companyId}/assets`]
  ],

  // Project operations
  CREATE_PROJECT: (companyId: string) => [
    [`/api/companies/${companyId}/carbon-farming-projects`],
    [`/api/companies/${companyId}`],
    ['/api/my-companies-all']
  ],

  // Document operations
  UPLOAD_DOCUMENT: (projectId: string, projectType: 'carbon-farming' | 'renewable-energy') => {
    const prefix = projectType === 'carbon-farming' 
      ? `/api/carbon-farming-projects/${projectId}`
      : `/api/renewable-energy-projects/${projectId}`;
    return [
      [`${prefix}/documents`]
    ];
  },

  // Mitigation Assessment
  UPDATE_MITIGATION: (companyId: string) => [
    [`/api/companies/${companyId}/mitigation-assessment`],
    [`/api/companies/${companyId}/setup-progress`],
    [`/api/companies/${companyId}`],
    ['/api/companies', companyId]
  ]
} as const;
