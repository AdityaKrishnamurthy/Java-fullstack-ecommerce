package com.ecommerce.config;

import com.ecommerce.model.Order;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bson.Document;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Makes sure the per-user idempotency index on orders only covers documents that
 * actually carry a clientRequestId string. Older deployments may still have the
 * previous sparse unique index, which also indexes explicit null values and
 * would reject ordinary orders that do not send a request id.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class OrderIndexInitializer implements ApplicationRunner {

    private static final String INDEX_NAME = "user_client_request_unique";

    private final MongoTemplate mongoTemplate;

    @Override
    public void run(ApplicationArguments args) {
        try {
            if (mongoTemplate.collectionExists("orders")) {
                Document listResult = mongoTemplate.executeCommand(new Document("listIndexes", "orders"));
                Document cursor = listResult.get("cursor", Document.class);
                List<Document> indexes = cursor == null ? null : cursor.getList("firstBatch", Document.class);
                if (indexes != null) {
                    for (Document index : indexes) {
                        if (INDEX_NAME.equals(index.getString("name"))) {
                            if (index.containsKey("partialFilterExpression")) {
                                return;
                            }
                            mongoTemplate.executeCommand(new Document("dropIndexes", "orders")
                                    .append("index", INDEX_NAME));
                            log.info("Replaced legacy idempotency index {} with partial index", INDEX_NAME);
                            break;
                        }
                    }
                }
            }
            Document index = new Document("key", new Document("userId", 1).append("clientRequestId", 1))
                    .append("name", INDEX_NAME)
                    .append("unique", true)
                    .append("partialFilterExpression",
                            new Document("clientRequestId", new Document("$type", "string")));
            mongoTemplate.executeCommand(new Document("createIndexes", "orders")
                    .append("indexes", List.of(index)));
        } catch (RuntimeException e) {
            log.warn("Could not verify order idempotency index: {}", e.getMessage());
        }
    }
}
