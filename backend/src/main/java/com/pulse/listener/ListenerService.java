package com.pulse.listener;

import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class ListenerService {

    public static final String SEEDED_LISTENER_ID = "listener-asha";
    private final Map<String, Listener> listeners = new LinkedHashMap<>();

    public ListenerService() {
        listeners.put(SEEDED_LISTENER_ID, new Listener(SEEDED_LISTENER_ID, "Asha", "online"));
        listeners.put("listener-rohan", new Listener("listener-rohan", "Rohan", "online"));
        listeners.put("listener-meera", new Listener("listener-meera", "Meera", "online"));
        listeners.put("listener-kabir", new Listener("listener-kabir", "Kabir", "online"));
        listeners.put("listener-priya", new Listener("listener-priya", "Priya", "online"));
        listeners.put("listener-arjun", new Listener("listener-arjun", "Arjun", "online"));
        listeners.put("listener-neha", new Listener("listener-neha", "Neha", "online"));
    }

    public Collection<Listener> listAll() {
        return listeners.values();
    }

    public Optional<Listener> findById(String id) {
        if (id == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(listeners.get(id));
    }
}
