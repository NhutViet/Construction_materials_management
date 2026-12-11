import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Select,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { RootState, AppDispatch } from '../../../store';
import {
  Invoice,
  ReturnRecord,
  createReturn,
  fetchReturnRecords,
} from '../../../store/slices/invoiceSlice';

interface ReturnModalProps {
  invoice: Invoice;
  open: boolean;
  onClose: () => void;
  onSuccess?: (invoice: Invoice) => void;
}

const SETTLEMENTS = [
  { value: 'debt', label: 'Trừ công nợ' },
  { value: 'cash', label: 'Hoàn tiền mặt' },
  { value: 'transfer', label: 'Chuyển khoản' },
  { value: 'credit', label: 'Ghi có lần sau' },
];

const money = (value: number) => `${Math.round(Number(value) || 0).toLocaleString('vi-VN')} VNĐ`;

const ReturnModal: React.FC<ReturnModalProps> = ({ invoice, open, onClose, onSuccess }) => {
  const dispatch = useDispatch<AppDispatch>();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { returnRecords, returnSaving } = useSelector((state: RootState) => state.invoice);

  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [restock, setRestock] = useState<Record<number, boolean>>({});
  const [settlement, setSettlement] = useState<'debt' | 'cash' | 'transfer' | 'credit'>('debt');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuantities({});
    setRestock({});
    setSettlement('debt');
    setNotes('');
    setError('');
    dispatch(fetchReturnRecords({ invoiceId: invoice._id }));
  }, [open, invoice._id, dispatch]);

  const invoiceReturns: ReturnRecord[] = useMemo(
    () => returnRecords.filter((record) => record.invoiceId === invoice._id),
    [returnRecords, invoice._id]
  );

  const returnedByIndex = useMemo(() => {
    const map = new Map<number, number>();
    invoiceReturns.forEach((record) => {
      (record.items || []).forEach((entry) => {
        const index = Number(entry.itemIndex);
        map.set(index, (map.get(index) || 0) + Number(entry.quantity || 0));
      });
    });
    return map;
  }, [invoiceReturns]);

  const netFactor = useMemo(() => {
    const items = invoice.items || [];
    const subtotal =
      Number(invoice.subtotal || 0) ||
      items.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0);
    const discount =
      Number(invoice.discountAmount || 0) > 0
        ? Number(invoice.discountAmount || 0)
        : (subtotal * Number(invoice.discountRate || 0)) / 100;
    return subtotal > 0 ? Math.max(0, (subtotal - discount) / subtotal) : 1;
  }, [invoice]);

  const rows = useMemo(
    () =>
      (invoice.items || []).map((item, index) => {
        const delivered = Number(item.deliveredQuantity || 0);
        const already = returnedByIndex.get(index) || 0;
        const maxReturn = Math.max(0, Math.round((delivered - already) * 100) / 100);
        const deliveredValue =
          item.deliveredAmount !== undefined && item.deliveredAmount !== null
            ? Number(item.deliveredAmount)
            : delivered * Number(item.unitPrice || 0);
        const effectiveUnitPrice =
          delivered > 0 ? deliveredValue / delivered : Number(item.unitPrice || 0);
        return { item, index, delivered, already, maxReturn, effectiveUnitPrice };
      }),
    [invoice, returnedByIndex]
  );

  const parsed = useMemo(
    () =>
      rows
        .map((row) => {
          const raw = quantities[row.index] ?? '';
          const value = Number(raw.replace(/\./g, '').replace(',', '.')) || 0;
          return { ...row, quantity: value };
        })
        .filter((row) => row.quantity > 0),
    [rows, quantities]
  );

  const totalReturn = useMemo(
    () =>
      Math.round(
        parsed.reduce((sum, row) => sum + row.quantity * row.effectiveUnitPrice * netFactor, 0)
      ),
    [parsed, netFactor]
  );

  const totalQuantity = parsed.reduce((sum, row) => sum + row.quantity, 0);

  const setQuantity = (index: number, value: string) => {
    setQuantities((prev) => ({ ...prev, [index]: value }));
  };

  const handleSubmit = async () => {
    setError('');
    if (!parsed.length) {
      setError('Vui lòng nhập số lượng trả hàng.');
      return;
    }
    for (const row of parsed) {
      if (row.quantity > row.maxReturn + 0.0001) {
        setError(
          `"${row.item.materialName}" chỉ còn ${row.maxReturn} ${row.item.unit || ''} có thể trả.`
        );
        return;
      }
    }

    const result = await dispatch(
      createReturn({
        id: invoice._id,
        data: {
          items: parsed.map((row) => ({
            itemIndex: row.index,
            quantity: row.quantity,
            restock: restock[row.index] !== false,
          })),
          settlement,
          notes: notes.trim(),
        },
      })
    );

    if (createReturn.fulfilled.match(result)) {
      onSuccess?.(result.payload.invoice);
      onClose();
    } else {
      setError((result.payload as string) || 'Không lưu được phiếu trả hàng.');
    }
  };

  return (
    <Dialog open={open} onClose={returnSaving ? undefined : onClose} maxWidth="sm" fullWidth fullScreen={isMobile}>
      <DialogTitle>Trả hàng · {invoice.invoiceNumber}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {invoice.customerName} · Chỉ trả được phần đã giao, không vượt quá số còn lại.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
          {rows.map((row) => {
            const disabled = row.maxReturn <= 0;
            return (
              <Box
                key={row.index}
                sx={{
                  border: '1px solid',
                  borderColor: disabled ? 'grey.200' : 'grey.300',
                  borderRadius: 2,
                  p: 1.5,
                  opacity: disabled ? 0.55 : 1,
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {row.item.materialName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Đã giao {row.delivered} {row.item.unit || ''}
                      {row.already > 0 ? ` · Đã trả ${row.already}` : ''}
                      {' · '}Có thể trả {row.maxReturn} {row.item.unit || ''}
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                    {money(row.effectiveUnitPrice)}/{row.item.unit || 'đv'}
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1, flexWrap: 'wrap' }}>
                  <TextField
                    size="small"
                    label="Số lượng trả"
                    value={quantities[row.index] ?? ''}
                    onChange={(event) => setQuantity(row.index, event.target.value)}
                    disabled={disabled || returnSaving}
                    inputProps={{ inputMode: 'decimal' }}
                    sx={{ width: 150 }}
                    InputProps={{
                      endAdornment: <InputAdornment position="end">{row.item.unit || ''}</InputAdornment>,
                    }}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={restock[row.index] !== false}
                        onChange={(event) =>
                          setRestock((prev) => ({ ...prev, [row.index]: event.target.checked }))
                        }
                        disabled={disabled || returnSaving}
                      />
                    }
                    label={<Typography variant="caption">Nhập lại kho</Typography>}
                  />
                  <Button
                    size="small"
                    onClick={() => setQuantity(row.index, String(row.maxReturn))}
                    disabled={disabled || returnSaving}
                    sx={{ ml: 'auto', minWidth: 0 }}
                  >
                    Trả hết
                  </Button>
                </Box>
              </Box>
            );
          })}
        </Box>

        <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <FormControl fullWidth size="small">
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5 }}>
              Xử lý tiền (trừ công nợ trước, phần vượt xử lý theo lựa chọn)
            </Typography>
            <Select
              value={settlement}
              onChange={(event) =>
                setSettlement(event.target.value as 'debt' | 'cash' | 'transfer' | 'credit')
              }
              disabled={returnSaving}
            >
              {SETTLEMENTS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            size="small"
            label="Ghi chú"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            disabled={returnSaving}
            multiline
            minRows={2}
          />
        </Box>

        <Box
          sx={{
            mt: 2,
            p: 1.5,
            borderRadius: 2,
            bgcolor: 'grey.50',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Box>
            <Typography variant="caption" color="text.secondary">
              Tổng tiền trả hàng
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, color: 'error.main' }}>
              {money(totalReturn)}
            </Typography>
          </Box>
          <Typography variant="caption" color="text.secondary">
            {totalQuantity.toLocaleString('vi-VN')} đơn vị
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={returnSaving}>
          Hủy
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={handleSubmit}
          disabled={returnSaving || !parsed.length}
          startIcon={returnSaving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Xác nhận trả hàng
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ReturnModal;
