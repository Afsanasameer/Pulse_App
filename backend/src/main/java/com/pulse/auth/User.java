package com.pulse.auth;

public class User {
    private final String id;
    private final String phone;
    private int balance;

    public User(String id, String phone, int balance) {
        this.id = id;
        this.phone = phone;
        this.balance = balance;
    }

    public String getId() {
        return id;
    }

    public String getPhone() {
        return phone;
    }

    public synchronized int getBalance() {
        return balance;
    }

    public synchronized void credit(int amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Top-up amount must be positive");
        }
        this.balance += amount;
    }

    public synchronized boolean tryDebit(int amount) {
        if (amount <= 0) {
            return true;
        }
        if (this.balance < amount) {
            return false;
        }
        this.balance -= amount;
        return true;
    }
}
