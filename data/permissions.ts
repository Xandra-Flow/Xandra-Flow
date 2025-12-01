
import type { View, PermissionAction, RolePermissions } from '../types';

const allViews: View[] = [
    'Dashboard', 
    'Email Inbox', 
    'Prospects', 
    'Campaigns', 
    'Workflows',
    'Lead Generation', 
    'Playbooks',
    'Training Center',
    'AI Generator',
    'Products', 
    'Analytics', 
    'Team Performance',
    'Live Call', 
    'Integrations', 
    'Settings',
    'Settings - Team', 
    'Settings - AI Provider', 
    'Settings - Roles', 
    'Settings - Billing', 
    'Settings - Certificates', 
    'Settings - Appearance', 
    'Settings - Email',
    'Settings - System',
    'Settings - Approvals'
];

const fullAccess: PermissionAction = { view: true, create: true, edit: true, delete: true };
const readOnly: PermissionAction = { view: true, create: false, edit: false, delete: false };
const noAccess: PermissionAction = { view: false, create: false, edit: false, delete: false };

const createPermissionsFromViews = (
    views: View[], 
    defaultAccess: Partial<PermissionAction> = fullAccess
): { [key in View]?: Partial<PermissionAction> } => {
    const permissions: { [key in View]?: Partial<PermissionAction> } = {};
    for (const view of allViews) {
        if (views.includes(view)) {
            const isReadOnlyView = ['Dashboard', 'Analytics', 'Playbooks'].includes(view);
            permissions[view] = isReadOnlyView ? readOnly : { ...fullAccess, ...defaultAccess };
        } else {
            permissions[view] = noAccess;
        }
    }
    permissions['Settings'] = { view: true };
    return permissions;
};

export const initialRolePermissions: RolePermissions = {
    'Super Admin': createPermissionsFromViews(allViews),
    'Admin': createPermissionsFromViews(allViews),
    'Super Manager': createPermissionsFromViews(allViews, { delete: false }), // Can do almost everything but delete system wide entities
    'Manager': createPermissionsFromViews([
        'Dashboard', 
        'Email Inbox', 
        'Prospects', 
        'Campaigns', 
        'Workflows',
        'Lead Generation', 
        'Products', 
        'Analytics', 
        'Team Performance',
        'Live Call', 
        'Integrations', 
        'Playbooks',
        'Training Center',
        'AI Generator',
        'Settings',
        'Settings - Team', 
        'Settings - Certificates',
        'Settings - Appearance',
        'Settings - Approvals',
        'Settings - Email'
    ]),
    'Member': createPermissionsFromViews(
        [
            'Dashboard', 
            'Email Inbox', 
            'Prospects', 
            'Campaigns', 
            'Workflows',
            'Live Call',
            'Playbooks',
            'Training Center',
            'AI Generator',
            'Settings',
        ],
        { view: true, create: true, edit: true, delete: false } 
    ),
};