'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
  Skeleton,
} from '@sitepilot/ui';
import { Download } from 'lucide-react';
import { InventoryKpis } from './components/InventoryKpis';
import { InventoryItemsTab } from './components/InventoryItemsTab';
import { InventoryItemDrawer } from './components/InventoryItemDrawer';
import { WarehousesTab } from './components/WarehousesTab';
import { WarehouseDrawer } from './components/WarehouseDrawer';
import { TransfersTab } from './components/TransfersTab';
import { TransferDrawer } from './components/TransferDrawer';
import { TransactionsTab } from './components/TransactionsTab';
import { format } from 'date-fns';
import { fetchAllInventoryItems } from '@/hooks/api/use-inventory';
import { downloadCsv } from '@/lib/download-csv';
import { getApiErrorMessage } from '@/lib/api/errors';
import { ImportButton } from '@/features/data-import/components/ImportButton';
import { PageAction, PageHeader } from '@/components/shared/PageHeader';

// Analytics is chart-heavy and sits behind a tab, so load it on demand.
const AnalyticsTab = dynamic(
  () => import('./components/AnalyticsTab').then((mod) => mod.AnalyticsTab),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-72 w-full rounded-xl" />
        ))}
      </div>
    ),
  },
);

export default function InventoryPage(): React.ReactElement {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string | null>(null);
  const [warehouseDrawerOpen, setWarehouseDrawerOpen] = useState(false);
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(null);
  const [transferDrawerOpen, setTransferDrawerOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  async function handleExport(): Promise<void> {
    setExporting(true);
    try {
      const items = await fetchAllInventoryItems();
      if (items.length === 0) {
        toast.error('No stock to export yet');
        return;
      }
      downloadCsv(
        `inventory_${format(new Date(), 'yyyy-MM-dd')}.csv`,
        ['Material', 'SKU', 'Store', 'Category', 'Unit', 'On hand', 'Reserved', 'Available', 'Incoming', 'Reorder level', 'Unit cost (INR)', 'Value (INR)', 'Status'],
        items.map((item) => [
          item.materialName, item.sku, item.warehouseName, item.categoryName, item.unit, item.quantity, item.reserved,
          item.available, item.incoming, item.reorderLevel, item.unitCost, item.value, item.status,
        ]),
      );
      toast.success(`Exported ${items.length} stock lines`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't export inventory. Try again."));
    } finally {
      setExporting(false);
    }
  }

  function handleSelectItem(itemId: string): void {
    setSelectedItemId(itemId);
    setItemDrawerOpen(true);
  }

  function handleSelectWarehouse(warehouseId: string): void {
    setSelectedWarehouseId(warehouseId);
    setWarehouseDrawerOpen(true);
  }

  function handleSelectTransfer(transferId: string): void {
    setSelectedTransferId(transferId);
    setTransferDrawerOpen(true);
  }

  return (
    <div className="flex-1 space-y-4 sm:space-y-6 p-4 md:p-8 pt-6">
      {/* Header */}
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
      >
        <PageHeader
          title="Inventory"
          description="Know exactly what you have, where it is, and when to reorder - across every warehouse and site store."
          actions={(
            <>
              <PageAction icon={Download} label={exporting ? 'Exporting…' : 'Export'} onClick={handleExport} disabled={exporting} />
              <ImportButton entity="OPENING_STOCK" />
            </>
          )}
        />
      </motion.div>

      {/* KPI Cards */}
      <InventoryKpis />

      {/* Tabs */}
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
      >
        <Tabs defaultValue="items">
          <TabsList className="mb-4 sm:flex-wrap sm:h-auto" data-tour="inventory-tabs">
            <TabsTrigger value="items">Items</TabsTrigger>
            <TabsTrigger value="warehouses">Warehouses</TabsTrigger>
            <TabsTrigger value="transfers">Transfers</TabsTrigger>
            <TabsTrigger value="transactions">Transactions</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="items">
            <InventoryItemsTab onSelect={handleSelectItem} />
          </TabsContent>

          <TabsContent value="warehouses">
            <WarehousesTab onSelect={handleSelectWarehouse} />
          </TabsContent>

          <TabsContent value="transfers">
            <TransfersTab onSelect={handleSelectTransfer} />
          </TabsContent>

          <TabsContent value="transactions">
            <TransactionsTab />
          </TabsContent>

          <TabsContent value="analytics">
            <AnalyticsTab />
          </TabsContent>
        </Tabs>
      </motion.div>

      <InventoryItemDrawer
        itemId={selectedItemId}
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />
      <WarehouseDrawer
        warehouseId={selectedWarehouseId}
        open={warehouseDrawerOpen}
        onClose={() => setWarehouseDrawerOpen(false)}
      />
      <TransferDrawer
        transferId={selectedTransferId}
        open={transferDrawerOpen}
        onClose={() => setTransferDrawerOpen(false)}
      />
    </div>
  );
}
