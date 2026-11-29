import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  CreditCardOutlined,
  OpenInNew as OpenInNewIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import AxiosInstance from '../../../store/AxiosInstance';

interface PaymentRecord {
  _id: string;
  invoiceId?: string | null;
  stockInId?: string | null;
  documentNumber: string;
  counterpartyName?: string;
  amount: number;
  method?: string;
  notes?: string;
  totalAmount?: number;
  paidAmountAfter?: number;
  remainingAfter?: number;
  paymentStatusAfter?: string;
  paidBy?: string;
  paidByName?: string;
  paidAt?: string;
  createdAt?: string;
}

const pad = (value: number) => String(value).padStart(2, '0');
const toDateInput = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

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

const paymentStatusLabel = (status?: string) => {
  switch (status) {
    case 'paid':
      return 'Đã thanh toán';
    case 'partial':
      return 'Thanh toán một phần';
    default:
      return 'Chưa thanh toán';
  }
};

const paymentStatusColor = (status?: string): any => {
  switch (status) {
    case 'paid':
      return 'success';
    case 'partial':
      return 'warning';
    default:
      return 'error';
  }
};

const documentType = (record: PaymentRecord) => (record.invoiceId ? 'invoice' : 'stock_in');

const PaymentHistoryPage: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const navigate = useNavigate();

  const [records, setRecords] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await AxiosInstance().get('/payment-records');
      setRecords(Array.isArray(response.data) ? response.data : []);
    } catch (loadError: any) {
      setError(loadError?.response?.data?.message || loadError?.message || 'Không tải được lịch sử thanh toán.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [typeFilter, methodFilter, statusFilter, fromDate, toDate]);

  const filteredRecords = useMemo(() => {
    const query = search.toLocaleLowerCase('vi-VN');
    return records.filter((record) => {
      const type = documentType(record);
      if (typeFilter && type !== typeFilter) return false;
      if (methodFilter && (record.method || 'cash') !== methodFilter) return false;
      if (statusFilter && (record.paymentStatusAfter || 'unpaid') !== statusFilter) return false;
      const paidAt = record.paidAt || record.createdAt || '';
      if (fromDate && paidAt && paidAt.slice(0, 10) < fromDate) return false;
      if (toDate && paidAt && paidAt.slice(0, 10) > toDate) return false;
      if (!query) return true;
      return [
        record.documentNumber,
        record.counterpartyName,
        record.notes,
        record.paidByName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('vi-VN')
        .includes(query);
    });
  }, [records, search, typeFilter, methodFilter, statusFilter, fromDate, toDate]);

  const totals = useMemo(() => {
    let received = 0;
    let paid = 0;
    filteredRecords.forEach((record) => {
      if (record.invoiceId) received += Number(record.amount || 0);
      else paid += Number(record.amount || 0);
    });
    return { received, paid, count: filteredRecords.length };
  }, [filteredRecords]);

  const paginatedRecords = useMemo(
    () => filteredRecords.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [filteredRecords, page, rowsPerPage]
  );

  const applyRange = (days: number | null) => {
    if (days === null) {
      setFromDate('');
      setToDate('');
      return;
    }
    const today = new Date();
    const start = new Date();
    start.setDate(today.getDate() - (days - 1));
    setFromDate(toDateInput(start));
    setToDate(toDateInput(today));
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setTypeFilter('');
    setMethodFilter('');
    setStatusFilter('');
    setFromDate('');
    setToDate('');
    setPage(0);
  };

  const openDocument = (record: PaymentRecord) => {
    navigate(record.invoiceId ? '/dashboard/orders' : '/dashboard/stock-in');
  };

  const summaryCards = [
    { label: 'Đã thu', value: formatCurrency(totals.received), color: 'success.main' },
    { label: 'Đã trả nhà cung cấp', value: formatCurrency(totals.paid), color: 'warning.main' },
    { label: 'Số lần thanh toán', value: totals.count.toLocaleString('vi-VN'), color: 'primary.main' },
  ];

  const typeChip = (record: PaymentRecord) =>
    record.invoiceId ? (
      <Chip size="small" label="Đơn hàng" color="primary" variant="outlined" />
    ) : (
      <Chip size="small" label="Nhập hàng" color="info" variant="outlined" />
    );

  const documentButton = (record: PaymentRecord) => (
    <Box
      component="span"
      onClick={() => openDocument(record)}
      sx={{
        display: 'inline-block',
        px: 1,
        py: 0.25,
        borderRadius: 1,
        bgcolor: record.invoiceId ? 'primary.50' : 'info.50',
        color: record.invoiceId ? 'primary.main' : 'info.main',
        border: '1px solid',
        borderColor: record.invoiceId ? 'primary.200' : 'info.200',
        fontWeight: 700,
        fontSize: '0.8rem',
        cursor: 'pointer',
        '&:hover': { textDecoration: 'underline' },
      }}
    >
      {record.documentNumber}
    </Box>
  );

  const mobileCards = paginatedRecords.map((record) => (
    <Paper key={record._id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', flexWrap: 'wrap', mb: 0.5 }}>
            {typeChip(record)}
            {documentButton(record)}
          </Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {record.counterpartyName || '—'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {formatDateTime(record.paidAt || record.createdAt)}
          </Typography>
        </Box>
        <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
          <Typography variant="caption" color="text.secondary">
            {record.invoiceId ? 'Thu tiền' : 'Trả NCC'}
          </Typography>
          <Typography
            variant="body2"
            sx={{ fontWeight: 700, color: record.invoiceId ? 'success.main' : 'warning.main' }}
          >
            {formatCurrency(record.amount)}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, mt: 1.25 }}>
        <Box>
          <Typography variant="caption" color="text.secondary">Tổng đơn</Typography>
          <Typography variant="body2">{formatCurrency(record.totalAmount)}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">Còn lại sau trả</Typography>
          <Typography variant="body2" sx={{ color: Number(record.remainingAfter || 0) > 0 ? 'error.main' : 'success.main' }}>
            {formatCurrency(record.remainingAfter)}
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">Phương thức</Typography>
          <Typography variant="body2">{methodLabel(record.method)}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">Người thanh toán</Typography>
          <Typography variant="body2">{record.paidByName || '—'}</Typography>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
        <Chip
          size="small"
          label={paymentStatusLabel(record.paymentStatusAfter)}
          color={paymentStatusColor(record.paymentStatusAfter)}
          variant="outlined"
        />
        {record.notes && (
          <Typography variant="caption" color="text.secondary" sx={{ maxWidth: '65%', textAlign: 'right' }}>
            {record.notes}
          </Typography>
        )}
      </Box>
    </Paper>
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
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Lịch sử thanh toán
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Từng lần thu tiền đơn hàng và trả tiền nhà cung cấp
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshIcon />} onClick={load} disabled={loading}>
          Làm mới
        </Button>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
          gap: 2,
          mb: 3,
        }}
      >
        {summaryCards.map((card) => (
          <Paper key={card.label} elevation={0} sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: 2 }}>
            <Typography variant="body2" color="text.secondary">{card.label}</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, color: card.color }}>{card.value}</Typography>
          </Paper>
        ))}
      </Box>

      <Paper elevation={0} sx={{ p: 2, mb: 2, border: '1px solid #e0e0e0', borderRadius: 2 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, 1fr)',
              md: 'minmax(240px, 2fr) repeat(3, minmax(140px, 1fr)) auto',
            },
            gap: 2,
            alignItems: 'center',
          }}
        >
          <TextField
            size="small"
            label="Tìm mã phiếu, khách hàng, ghi chú..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            InputProps={{
              startAdornment: <SearchIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
          />
          <TextField
            select
            size="small"
            label="Loại phiếu"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <MenuItem value="">Tất cả</MenuItem>
            <MenuItem value="invoice">Đơn hàng</MenuItem>
            <MenuItem value="stock_in">Nhập hàng</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Phương thức"
            value={methodFilter}
            onChange={(event) => setMethodFilter(event.target.value)}
          >
            <MenuItem value="">Tất cả</MenuItem>
            <MenuItem value="cash">Tiền mặt</MenuItem>
            <MenuItem value="online">Chuyển khoản</MenuItem>
            <MenuItem value="debt">Công nợ</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Sau thanh toán"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <MenuItem value="">Tất cả</MenuItem>
            <MenuItem value="unpaid">Chưa thanh toán</MenuItem>
            <MenuItem value="partial">Thanh toán một phần</MenuItem>
            <MenuItem value="paid">Đã thanh toán</MenuItem>
          </TextField>
          <Button variant="text" onClick={resetFilters}>
            Xóa lọc
          </Button>
        </Box>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 220px)) auto' },
            gap: 2,
            alignItems: 'center',
            mt: 2,
          }}
        >
          <TextField
            size="small"
            type="date"
            label="Từ ngày"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            size="small"
            type="date"
            label="Đến ngày"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Chip size="small" label="Hôm nay" onClick={() => applyRange(1)} />
            <Chip size="small" label="7 ngày" onClick={() => applyRange(7)} />
            <Chip size="small" label="30 ngày" onClick={() => applyRange(30)} />
            <Chip size="small" label="Tất cả" variant={!fromDate && !toDate ? 'filled' : 'outlined'} onClick={() => applyRange(null)} />
          </Box>
        </Box>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Paper elevation={0} sx={{ border: '1px solid #e0e0e0', borderRadius: 2, overflow: 'hidden' }}>
        {loading && <LinearProgress />}

        {isMobile ? (
          <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {!loading && paginatedRecords.length === 0 && (
              <Box sx={{ textAlign: 'center', py: 5 }}>
                <CreditCardOutlined sx={{ fontSize: 42, color: 'text.disabled', mb: 1 }} />
                <Typography color="text.secondary">Chưa có lần thanh toán nào khớp bộ lọc.</Typography>
              </Box>
            )}
            {mobileCards}
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Thời gian</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Loại</TableCell>
                  <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Mã phiếu</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Đối tượng</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Số tiền</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Phương thức</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Người thanh toán</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Còn lại</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Ghi chú</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading && paginatedRecords.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={11} align="center" sx={{ py: 6 }}>
                      <CreditCardOutlined sx={{ fontSize: 42, color: 'text.disabled', mb: 1 }} />
                      <Typography color="text.secondary">Chưa có lần thanh toán nào khớp bộ lọc.</Typography>
                    </TableCell>
                  </TableRow>
                )}
                {paginatedRecords.map((record) => (
                  <TableRow key={record._id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(record.paidAt || record.createdAt)}</TableCell>
                    <TableCell>{typeChip(record)}</TableCell>
                    <TableCell>{documentButton(record)}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{record.counterpartyName || '—'}</Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 700, color: record.invoiceId ? 'success.main' : 'warning.main' }}>
                      {formatCurrency(record.amount)}
                    </TableCell>
                    <TableCell>{methodLabel(record.method)}</TableCell>
                    <TableCell>{record.paidByName || '—'}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', color: Number(record.remainingAfter || 0) > 0 ? 'error.main' : 'success.main' }}>
                      {formatCurrency(record.remainingAfter)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={paymentStatusLabel(record.paymentStatusAfter)}
                        color={paymentStatusColor(record.paymentStatusAfter)}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell sx={{ maxWidth: 220 }}>
                      <Typography variant="body2" noWrap title={record.notes || ''}>{record.notes || '—'}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title={record.invoiceId ? 'Mở danh sách đơn hàng' : 'Mở danh sách nhập hàng'}>
                        <IconButton size="small" onClick={() => openDocument(record)}>
                          <OpenInNewIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <TablePagination
          component="div"
          count={filteredRecords.length}
          page={page}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[20, 50, 100]}
          labelRowsPerPage="Số dòng"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} / ${count}`}
        />
      </Paper>
    </Container>
  );
};

export default PaymentHistoryPage;
