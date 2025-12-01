import type { Deal } from '../types';

export const initialDeals: Deal[] = [
    {
        id: 'deal1',
        prospectId: '1',
        name: 'Q3 Infrastructure Upgrade',
        status: 'Negotiating',
        createdAt: new Date('2024-07-20T10:00:00Z'),
        updatedAt: new Date('2024-07-25T14:30:00Z'),
        lineItems: []
    },
    {
        id: 'deal2',
        prospectId: '1',
        name: 'InnovateCorp - New Deal',
        status: 'Proposal',
        createdAt: new Date('2024-07-26T11:00:00Z'),
        updatedAt: new Date('2024-07-26T11:00:00Z'),
        lineItems: [
            { id: 'li_smac1', productId: 'prod_smac1', name: 'Social Media Ad Campaign T1', basePrice: 1200.00, billingType: 'Monthly', commissionRate: 0.25 },
            { id: 'li_web2', productId: 'prod_web2', name: 'Website T2', basePrice: 500.00, billingType: 'One-time', commissionRate: 0.25 },
            { id: 'li_smm_launch', productId: 'prod_smm_launch', name: 'SMM Launch Plan', basePrice: 1800.00, billingType: 'Monthly', commissionRate: 0.25 },
            { id: 'li_seo3', productId: 'prod_seo3', name: 'SEO T3', basePrice: 1200.00, billingType: 'Monthly', commissionRate: 0.25 },
            { id: 'li_vbid2', productId: 'prod_vbid2', name: 'Visual Brand Identity T2', basePrice: 2000.00, billingType: 'One-time', commissionRate: 0.25 },
            { id: 'li_smac3', productId: 'prod_smac3', name: 'Social Media Ad Campaign T3', basePrice: 4500.00, billingType: 'Monthly', commissionRate: 0.30 },
            { id: 'li_smac2', productId: 'prod_smac2', name: 'Social Media Ad Campaign T2', basePrice: 1100.00, billingType: 'Monthly', commissionRate: 0.25 }
        ]
    }
];