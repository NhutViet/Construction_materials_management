import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Refresh as RefreshIcon, WbSunnyOutlined } from '@mui/icons-material';
import AxiosInstance from '../../../store/AxiosInstance';

interface InvoiceItem {
  materialId?: string;
  materialName: string;
  quantity: number;
  totalPrice: number;
  unit?: string;
}

interface Invoice {
  _id: string;
  invoiceNumber: string;
  customerName: string;
  subtotal: number;
  discountRate?: number;
  discountAmount?: number;
  paidAmount: number;
  remainingAmount: number;
  status: string;
  items: InvoiceItem[];
  createdAt: string;
}

interface Material {
  _id: string;
  importCost?: number;
}

interface ReturnRecord {
  _id: string;
  invoiceId: string;
  returnDate: string;
  totalAmount?: number;
  items?: {
    itemIndex: number;
    materialId?: string | null;
    materialName: string;
    unit?: string;
    quantity: number;
    totalPrice?: number;
    netAmount?: number;
    costAmount?: number;
    restock?: boolean;
  }[];
}

interface TodaySoldItem {
  key: string;
  name: string;
  unit: string;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
}

const formatCurrency = (value?: number) =>
  `${Number(value || 0).toLocaleString('vi-VN')} VNĐ`;

const formatNumber = (value?: number) =>
  Number(value || 0).toLocaleString('vi-VN');

const TodayPage: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [invoiceResponse, materialResponse, returnResponse] = await Promise.all([
        AxiosInstance().get('/invoices', { params: { limit: 1000 } }),
        AxiosInstance().get('/materials'),
        AxiosInstance().get('/returns', { params: { limit: 1000 } }),
      ]);
      const invoiceData = invoiceResponse.data;
      setInvoices(Array.isArray(invoiceData) ? invoiceData : invoiceData?.invoices || []);
      setMaterials(Array.isArray(materialResponse.data) ? materialResponse.data : []);
      setReturns(Array.isArray(returnResponse.data) ? returnResponse.data : []);
    } catch (loadError: any) {
      setError(
        loadError?.response?.data?.message ||
          loadError?.message ||
          'Không tải được dữ liệu hôm nay.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const todayInvoices = useMemo(() => {
    const today = new Date().toDateString();
    return invoices.filter(
      (invoice) =>
        invoice.status !== 'cancelled' &&
        invoice.createdAt &&
        new Date(invoice.createdAt).toDateString() === today
    );
  }, [invoices]);

  const todayReturns = useMemo(() => {
    const today = new Date().toDateString();
    return returns.filter(
      (record) =>
        record.returnDate && new Date(record.returnDate).toDateString() === today
    );
  }, [returns]);

  const soldItems = useMemo(() => {
    const costByMaterial = new Map(
      materials.map((material) => [material._id, Number(material.importCost || 0)])
    );
    const totals = new Map<string, TodaySoldItem>();

    todayInvoices.forEach((invoice) => {
      const subtotal = Number(
        invoice.subtotal ||
          (invoice.items || []).reduce((sum, item) => sum + Number(item.totalPrice || 0), 0)
      );
      const discountAmount =
        Number(invoice.discountAmount || 0) > 0
          ? Number(invoice.discountAmount || 0)
          : (subtotal * Number(invoice.discountRate || 0)) / 100;
      const netFactor = subtotal > 0 ? Math.max(0, (subtotal - discountAmount) / subtotal) : 1;

      (invoice.items || []).forEach((item) => {
        const materialId = item.materialId || '';
        const key = `${item.materialId || item.materialName}|${item.unit || ''}`;
        const cost = Number(item.quantity || 0) * Number(costByMaterial.get(materialId) || 0);
        const revenue = Number(item.totalPrice || 0) * netFactor;
        const existing = totals.get(key);

        if (existing) {
          existing.quantity += Number(item.quantity || 0);
          existing.revenue += revenue;
          existing.cost += cost;
          existing.profit = existing.revenue - existing.cost;
        } else {
          totals.set(key, {
            key,
            name: item.materialName || 'Vật tư',
            unit: item.unit || '',
            quantity: Number(item.quantity || 0),
            revenue,
            cost,
            profit: revenue - cost,
          });
        }
      });
    });

    // Trả hàng hôm nay trừ thẳng vào doanh thu, số lượng và giá vốn.
    todayReturns.forEach((record) => {
      (record.items || []).forEach((entry) => {
        const key = `${entry.materialId || entry.materialName}|${entry.unit || ''}`;
        const quantity = Number(entry.quantity || 0);
        const revenue = Number(entry.netAmount ?? entry.totalPrice ?? 0);
        const cost = Number(entry.costAmount || 0);
        const existing = totals.get(key);

        if (existing) {
          existing.quantity -= quantity;
          existing.revenue -= revenue;
          existing.cost -= cost;
          existing.profit = existing.revenue - existing.cost;
        } else {
          totals.set(key, {
            key,
            name: entry.materialName || 'Vật tư',
            unit: entry.unit || '',
            quantity: -quantity,
            revenue: -revenue,
            cost: -cost,
            profit: -revenue + cost,
          });
        }
      });
    });

    return Array.from(totals.values())
      .map((item) => ({
        ...item,
        quantity: Math.round(item.quantity * 100) / 100,
        revenue: Math.round(item.revenue * 100) / 100,
        cost: Math.round(item.cost * 100) / 100,
        profit: Math.round(item.profit * 100) / 100,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [todayInvoices, materials, todayReturns]);

  const totals = useMemo(() => {
    const revenue = soldItems.reduce((sum, item) => sum + item.revenue, 0);
    const cost = soldItems.reduce((sum, item) => sum + item.cost, 0);
    const profit = revenue - cost;
    const paid = todayInvoices.reduce((sum, invoice) => sum + Number(invoice.paidAmount || 0), 0);
    const debt = todayInvoices.reduce((sum, invoice) => sum + Number(invoice.remainingAmount || 0), 0);
    const returnedTotal = todayReturns.reduce(
      (sum, record) => sum + Number(record.totalAmount || 0),
      0
    );
    return {
      revenue: Math.round(revenue * 100) / 100,
      cost: Math.round(cost * 100) / 100,
      profit: Math.round(profit * 100) / 100,
      margin: revenue > 0 ? (profit / revenue) * 100 : 0,
      paid: Math.round(paid * 100) / 100,
      debt: Math.round(debt * 100) / 100,
      returnedTotal: Math.round(returnedTotal * 100) / 100,
      count: todayInvoices.length,
    };
  }, [soldItems, todayInvoices, todayReturns]);

  const summaryCards = [
    {
      label: 'Doanh thu',
      value: formatCurrency(totals.revenue),
      subtitle:
        totals.returnedTotal > 0
          ? `${totals.count} hóa đơn · Trả hàng ${formatCurrency(totals.returnedTotal)}`
          : `${totals.count} hóa đơn`,
      color: 'primary.main',
    },
    {
      label: 'Lợi nhuận gộp',
      value: formatCurrency(totals.profit),
      subtitle: `Biên ${totals.margin.toFixed(1)}% · tạm tính`,
      color: totals.profit >= 0 ? 'success.main' : 'error.main',
    },
    {
      label: 'Đã thu',
      value: formatCurrency(totals.paid),
      subtitle: `Còn nợ ${formatCurrency(totals.debt)}`,
      color: 'success.main',
    },
    {
      label: 'Giá vốn',
      value: formatCurrency(totals.cost),
      subtitle: 'Theo giá nhập hiện tại',
      color: 'info.main',
    },
  ];

  const itemRows = soldItems.map((item) => (
    <TableRow key={item.key} hover>
      <TableCell sx={{ fontWeight: 600 }}>{item.name}</TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        {formatNumber(item.quantity)} {item.unit}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap', color: 'primary.main', fontWeight: 600 }}>
        {formatCurrency(item.revenue)}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap', color: 'warning.main' }}>
        {formatCurrency(item.cost)}
      </TableCell>
      <TableCell
        align="right"
        sx={{
          whiteSpace: 'nowrap',
          fontWeight: 700,
          color: item.profit >= 0 ? 'success.main' : 'error.main',
        }}
      >
        {formatCurrency(item.profit)}
      </TableCell>
    </TableRow>
  ));

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: { xs: 'flex-start', sm: 'center' },
          justifyContent: 'space-between',
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 1.5,
          mb: 2,
        }}
      >
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WbSunnyOutlined color="primary" />
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              Hôm nay
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary">
            {new Date().toLocaleDateString('vi-VN')} · Số liệu theo hóa đơn tạo trong ngày
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshIcon />} onClick={load} disabled={loading}>
          Làm mới
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {loading && invoices.length === 0 ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
              gap: 2,
              mb: 3,
            }}
          >
            {summaryCards.map((card) => (
              <Paper
                key={card.label}
                elevation={0}
                sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: 2 }}
              >
                <Typography variant="body2" color="text.secondary">
                  {card.label}
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: card.color }}>
                  {card.value}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {card.subtitle}
                </Typography>
              </Paper>
            ))}
          </Box>

          <Paper elevation={0} sx={{ border: '1px solid #e0e0e0', borderRadius: 2, overflow: 'hidden' }}>
            <Box sx={{ p: 2, borderBottom: '1px solid #e0e0e0' }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Mặt hàng bán hôm nay
              </Typography>
            </Box>

            {soldItems.length === 0 ? (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography color="text.secondary">
                  Hôm nay chưa bán được mặt hàng nào.
                </Typography>
              </Box>
            ) : isMobile ? (
              <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {soldItems.map((item) => (
                  <Paper key={item.key} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {item.name}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: 'primary.main' }}>
                        {formatCurrency(item.revenue)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, mt: 1 }}>
                      <Box>
                        <Typography variant="caption" color="text.secondary">Số lượng</Typography>
                        <Typography variant="body2">{formatNumber(item.quantity)} {item.unit}</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption" color="text.secondary">Giá vốn</Typography>
                        <Typography variant="body2" color="warning.main">{formatCurrency(item.cost)}</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption" color="text.secondary">Lợi nhuận</Typography>
                        <Typography variant="body2" sx={{ color: item.profit >= 0 ? 'success.main' : 'error.main' }}>
                          {formatCurrency(item.profit)}
                        </Typography>
                      </Box>
                    </Box>
                  </Paper>
                ))}
              </Box>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Mặt hàng</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Số lượng</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Doanh thu</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Giá vốn</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Lợi nhuận</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>{itemRows}</TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </>
      )}
    </Container>
  );
};

export default TodayPage;
