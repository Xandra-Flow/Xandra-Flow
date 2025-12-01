
import React, { createContext, useContext } from 'react';
import type { User, RolePermissions, PermissionAction, View } from '../types';

interface PermissionContextType {
    user: User | null;
    permissions: RolePermissions;
}

export const PermissionContext = createContext<PermissionContextType>({ user: null, permissions: {} as RolePermissions });

const defaultPermissions: PermissionAction = {
    view: false, create: false, edit: false, delete: false,
};

export const usePermissions = (view: View): PermissionAction => {
    const context = useContext(PermissionContext);
    if (!context || !context.user) return defaultPermissions;
    const userPermissions = context.permissions[context.user.role];
    if (!userPermissions) return defaultPermissions;
    const specificPermissions = userPermissions[view] || {};
    return { ...defaultPermissions, ...specificPermissions };
};

export const useHasPermission = (view: View) => {
    const { view: canView } = usePermissions(view);
    return canView;
}
