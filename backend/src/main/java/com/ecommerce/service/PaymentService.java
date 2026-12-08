package com.ecommerce.service;

import com.ecommerce.model.Order;
import com.ecommerce.model.Payment;
import com.ecommerce.repository.OrderRepository;
import com.ecommerce.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;

    /**
     * Demo checkout only supports simulated cash on delivery. No card, UPI or
     * bank details are collected or stored. The order stays payment-pending
     * until the order is marked delivered.
     */
    public Payment createCodPaymentIntent(Order order) {
        Payment payment = Payment.builder()
                .orderId(order.getId())
                .userId(order.getUserId())
                .amount(order.getTotalAmount())
                .currency("INR")
                .method(Payment.PaymentMethod.COD)
                .status(Payment.PaymentStatus.INITIATED)
                .build();
        payment = paymentRepository.save(payment);

        order.setPaymentId(payment.getId());
        order.setPaymentStatus(Order.PaymentStatus.PENDING);
        try {
            orderRepository.save(order);
        } catch (RuntimeException e) {
            paymentRepository.deleteById(payment.getId());
            order.setPaymentId(null);
            throw e;
        }
        return payment;
    }

    public void markCodCollected(Order order) {
        Payment payment = order.getPaymentId() != null
                ? paymentRepository.findById(order.getPaymentId()).orElse(null)
                : paymentRepository.findByOrderId(order.getId()).orElse(null);
        if (payment == null || payment.getStatus() == Payment.PaymentStatus.SUCCESS) {
            return;
        }
        payment.setStatus(Payment.PaymentStatus.SUCCESS);
        payment.setCompletedAt(LocalDateTime.now());
        if (payment.getTransactionId() == null) {
            payment.setTransactionId("COD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        }
        paymentRepository.save(payment);
    }

    public void markRefunded(Order order) {
        Payment payment = order.getPaymentId() != null
                ? paymentRepository.findById(order.getPaymentId()).orElse(null)
                : paymentRepository.findByOrderId(order.getId()).orElse(null);
        if (payment == null) {
            return;
        }
        payment.setStatus(Payment.PaymentStatus.REFUNDED);
        paymentRepository.save(payment);
    }

    public void deletePayment(String paymentId) {
        if (paymentId == null) {
            return;
        }
        try {
            paymentRepository.deleteById(paymentId);
        } catch (RuntimeException e) {
            log.warn("Could not delete payment {} while rolling back order", paymentId, e);
        }
    }
}
