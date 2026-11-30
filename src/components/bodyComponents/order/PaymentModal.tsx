import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Button,
  Box,
  Typography,
  Alert,
  CircularProgress,
  Checkbox,
  FormControlLabel,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import { Payment as PaymentIcon } from '@mui/icons-material';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../store';
import { processPayment } from '../../../store/slices/invoiceSlice';
import { sendPaymentSuccessNotification, sendInvoiceCompletionNotification, sendPaymentPartialNotification } from '../../../utils/notificationUtils';
import { getBankInfoFromUser } from '../../../config/vietqrConfig';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  invoice: any;
  onSuccess?: () => void;
}

const PaymentModal: React.FC<PaymentModalProps> = ({ 
  open, 
  onClose, 
  invoice, 
  onSuccess 
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading } = useSelector((state: RootState) => state.invoice);
  const user = useSelector((state: RootState) => state.auth.user);
  const bankInfo = getBankInfoFromUser(user || {});
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('cash');
  const [notes, setNotes] = useState<string>('');
  const [transferConfirmed, setTransferConfirmed] = useState(false);
  const [error, setError] = useState<string>('');

  const isTransfer = paymentMethod === 'online';

  useEffect(() => {
    setTransferConfirmed(false);
  }, [paymentAmount, paymentMethod]);

  useEffect(() => {
    if (open && invoice) {
      setPaymentAmount(invoice.remainingAmount || invoice.totalAmount || 0);
      setPaymentMethod(invoice.paymentMethod || 'cash');
      setTransferConfirmed(false);
    }
  }, [open, invoice]);


  const handlePaymentAmountChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(event.target.value) || 0;
    setPaymentAmount(value);
    setError('');
  };

  const handleNotesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNotes(event.target.value);
  };

  const handleSubmit = async () => {
    if (!invoice) return;

    // Validation
    if (paymentAmount <= 0) {
      setError('Số tiền thanh toán phải lớn hơn 0');
      return;
    }

    if (paymentAmount > (invoice.remainingAmount || invoice.totalAmount)) {
      setError('Số tiền thanh toán không được vượt quá số tiền còn lại');
      return;
    }

    if (isTransfer && !transferConfirmed) {
      setError('Vui lòng xác nhận đã chuyển khoản thành công.');
      return;
    }

    try {
      // Process payment
      const updatedInvoice = await dispatch(processPayment({
        id: invoice._id,
        data: {
          amount: paymentAmount,
          notes: notes.trim() || undefined,
          paymentMethod
        }
      })).unwrap();

      // Send payment success notification
      await sendPaymentSuccessNotification(
        dispatch,
        updatedInvoice,
        paymentAmount,
        updatedInvoice.paymentMethod === 'cash' ? 'Tiền mặt' : 
        updatedInvoice.paymentMethod === 'online' ? 'Chuyển khoản' : 'Nợ'
      );

      // Check if payment is complete
      if (updatedInvoice.paymentStatus === 'paid') {
        // Send invoice completion notification
        await sendInvoiceCompletionNotification(dispatch, updatedInvoice);
      } else if (updatedInvoice.paymentStatus === 'partial') {
        // Send partial payment notification
        await sendPaymentPartialNotification(
          dispatch,
          updatedInvoice,
          paymentAmount,
          updatedInvoice.remainingAmount
        );
      }

      // Reset form
      setPaymentAmount(0);
      setPaymentMethod('cash');
      setTransferConfirmed(false);
      setNotes('');
      setError('');

      // Close modal and call success callback
      onClose();
      if (onSuccess) {
        onSuccess();
      }
    } catch (error: any) {
      setError(error || 'Có lỗi xảy ra khi xử lý thanh toán');
    }
  };

  const handleClose = () => {
    setPaymentAmount(0);
    setPaymentMethod('cash');
    setTransferConfirmed(false);
    setNotes('');
    setError('');
    onClose();
  };

  if (!invoice) return null;

  const remainingAmount = invoice.remainingAmount || invoice.totalAmount;
  const paidAmount = invoice.paidAmount || 0;

  return (
    <Dialog 
      open={open} 
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      fullScreen={isMobile}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <PaymentIcon color="primary" />
        <Typography variant="h6">
          Thanh toán hóa đơn
        </Typography>
      </DialogTitle>
      
      <DialogContent>
        <Box sx={{ mb: 3 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Hóa đơn: {invoice.invoiceNumber}
          </Typography>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Khách hàng: {invoice.customerName}
          </Typography>
        </Box>

        <Box sx={{ mb: 3, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
          <Typography variant="subtitle2" gutterBottom>
            Thông tin thanh toán
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2">Tổng tiền hóa đơn:</Typography>
            <Typography variant="body2" fontWeight="bold">
              {invoice.totalAmount?.toLocaleString()} VNĐ
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2">Đã thanh toán:</Typography>
            <Typography variant="body2" color="success.main">
              {paidAmount?.toLocaleString()} VNĐ
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="body2" fontWeight="bold">Còn lại:</Typography>
            <Typography variant="body2" fontWeight="bold" color="error.main">
              {remainingAmount?.toLocaleString()} VNĐ
            </Typography>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <TextField
          fullWidth
          label="Số tiền thanh toán"
          type="number"
          value={paymentAmount || ''}
          onChange={handlePaymentAmountChange}
          placeholder="Nhập số tiền thanh toán"
          sx={{ mb: 2 }}
          InputProps={{
            endAdornment: <Typography variant="body2" color="text.secondary">VNĐ</Typography>
          }}
          helperText={`Tối đa: ${remainingAmount?.toLocaleString()} VNĐ`}
        />

        <TextField
          fullWidth
          select
          label="Phương thức thanh toán"
          value={paymentMethod}
          onChange={(event) => setPaymentMethod(event.target.value)}
          sx={{ mb: 2 }}
        >
          <MenuItem value="cash">Tiền mặt</MenuItem>
          <MenuItem value="online">Chuyển khoản</MenuItem>
          <MenuItem value="debt">Công nợ</MenuItem>
        </TextField>

        {isTransfer && paymentAmount > 0 && (
          <Box
            sx={{
              mb: 2,
              p: 2,
              border: '1px solid #e0e0e0',
              borderRadius: 2,
              bgcolor: 'grey.50',
              textAlign: 'center',
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Quét mã VietQR để chuyển khoản
            </Typography>
            <Box
              component="img"
              src={`https://img.vietqr.io/image/${bankInfo.bankCode}-${bankInfo.accountNo}-compact.jpg?amount=${Math.round(paymentAmount)}&addInfo=${encodeURIComponent('Thanh toan HD ' + invoice.invoiceNumber)}&accountName=${encodeURIComponent(bankInfo.accountName)}`}
              alt="VietQR"
              sx={{ width: '100%', maxWidth: 260, mx: 'auto', my: 1.5, display: 'block', borderRadius: 2 }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {bankInfo.bankName} · {bankInfo.accountNo}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {bankInfo.accountName}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700, color: 'primary.main', mt: 1 }}>
              {paymentAmount.toLocaleString('vi-VN')} VNĐ
            </Typography>
            <FormControlLabel
              sx={{ mt: 1, justifyContent: 'center', ml: 0 }}
              control={(
                <Checkbox
                  checked={transferConfirmed}
                  onChange={(event) => setTransferConfirmed(event.target.checked)}
                />
              )}
              label="Tôi đã chuyển khoản thành công"
            />
          </Box>
        )}

        <TextField
          fullWidth
          label="Ghi chú (tùy chọn)"
          multiline
          rows={3}
          value={notes}
          onChange={handleNotesChange}
          placeholder="Nhập ghi chú về thanh toán..."
        />
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button 
          onClick={handleClose}
          disabled={isLoading}
        >
          Hủy
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          startIcon={isLoading ? <CircularProgress size={20} /> : <PaymentIcon />}
          disabled={isLoading || paymentAmount <= 0 || (isTransfer && !transferConfirmed)}
          sx={{ 
            bgcolor: 'success.main',
            '&:hover': { bgcolor: 'success.dark' }
          }}
        >
          {isLoading ? 'Đang xử lý...' : 'Xác nhận thanh toán'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PaymentModal;
