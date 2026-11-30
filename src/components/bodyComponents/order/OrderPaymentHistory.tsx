import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Paper,
  Typography,
} from '@mui/material';
import AxiosInstance from '../../../store/AxiosInstance';

interface PaymentRecord {
  _id: string;
  invoiceId?: string | null;
  amount: number;
  method?: string;
  notes?: string;
  paidAmountAfter?: number;
  remainingAfter?: number;
  paymentStatusAfter?: string;
  paidByName?: string;
  paidAt?: string;
  createdAt?: string;
}

interface OrderPaymentHistoryProps {
  invoiceId?: string | null;
  refreshKey?: string | number | null;
  showTitle?: boolean;
}

const formatCurrency = (value?: number) =>
  `${Number(value || 0).toLocaleString('vi-VN')} VNĐ`;

const formatDateTime = (value?: string) =>
  value ? new Date(value).toLocaleString('vi-VN') : '—';

const methodLabel = (method?: string) => {
  switch (method) {
    case 'cash':
      return 'Tiền mặt';
    case 'online':
      return 'Chuyển khoản';
    case 'debt':
      return 'Công nợ';
    default:
      return '—';
  }
};

const OrderPaymentHistory: React.FC<OrderPaymentHistoryProps> = ({ invoiceId, refreshKey, showTitle = true }) => {
  const [records, setRecords] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!invoiceId) {
      setRecords([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    AxiosInstance()
      .get('/payment-records', { params: { invoiceId } })
      .then((response) => {
        if (!cancelled) {
          setRecords(Array.isArray(response.data) ? response.data : []);
        }
      })
      .catch((loadError: any) => {
        if (!cancelled) {
          setError(
            loadError?.response?.data?.message ||
              loadError?.message ||
              'Không tải được lịch sử thanh toán.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [invoiceId, refreshKey]);

  if (!invoiceId) return null;

  const totalPaid = records.reduce((sum, record) => sum + Number(record.amount || 0), 0);

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 1.5, sm: 2 },
        mb: { xs: 2, sm: 3 },
        bgcolor: 'grey.50',
        borderRadius: 1,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          mb: 1.5,
        }}
      >
        <Box>
          {showTitle && (
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Lịch sử thanh toán
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary">
            {records.length} lần · Tổng {formatCurrency(totalPaid)}
          </Typography>
        </Box>
        <Chip size="small" label={`${records.length} lần`} color="primary" variant="outlined" />
      </Box>

      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress size={24} />
        </Box>
      )}

      {!loading && error && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {error}
        </Alert>
      )}

      {!loading && !error && records.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
          Chưa có lần thanh toán nào được ghi nhận.
        </Typography>
      )}

      {!loading && !error && records.length > 0 && (
        <Box sx={{ maxHeight: 260, overflowY: 'auto', pr: 0.5 }}>
          {records.map((record, index) => (
            <Box
              key={record._id}
              sx={{
                py: 1,
                borderBottom: index < records.length - 1 ? '1px solid #e5e7eb' : 'none',
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'success.main' }}>
                    {formatCurrency(record.amount)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {formatDateTime(record.paidAt || record.createdAt)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {methodLabel(record.method)} · {record.paidByName || '—'}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    Còn lại
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 600,
                      color: Number(record.remainingAfter || 0) > 0 ? 'error.main' : 'success.main',
                    }}
                  >
                    {formatCurrency(record.remainingAfter)}
                  </Typography>
                </Box>
              </Box>
              {record.notes && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  Ghi chú: {record.notes}
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
};

export default OrderPaymentHistory;
