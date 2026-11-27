namespace Cantina.Api.Models;
public class Product {
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public decimal Price { get; set; }
    public string Category { get; set; } = "";
    public string Image { get; set; } = "";
    public bool Popular { get; set; }
    public bool Available { get; set; } = true;
    public int Stock { get; set; } = 30;
}
public class Order {
    public bool StockReserved { get; set; }
    public Guid? AccountId { get; set; }
    public Guid Id { get; set; }
    public DateTime CreatedAt { get; set; }
    public string Customer { get; set; } = "";
    public string PickupTime { get; set; } = "";
    public string Payment { get; set; } = "";
    public string? PickupDate { get; set; }
    public string? PickupCode { get; set; }
    public string PaymentStatus { get; set; } = "Legacy";
    public decimal Total { get; set; }
    public string Status { get; set; } = "Received";
    public List<OrderItem> Items { get; set; } = [];
}
public class OrderItem {
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string ProductName { get; set; } = "";
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
}
public record OrderInput(Guid Id, string? Customer, string? PickupTime, string? Payment, List<ItemInput>? Items, string? PickupDate);
public record ItemInput(int ProductId, int Quantity);

public class Account {
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = "Customer";
}
public record RegisterInput(string? Name, string? Email, string? Password);
public record LoginInput(string? Email, string? Password);

public record StatusInput(string? Status, string? PickupCode);
public record ProductInput(string? Name, string? Description, decimal? Price, string? Category, string? Image, bool Popular, bool Available, int? Stock);

public class CantinaSettings {
    public int Id { get; set; } = 1;
    public bool Open { get; set; } = true;
    public string Days { get; set; } = "1,2,3,4,5";
    public string OpensAt { get; set; } = "20:30";
    public string ClosesAt { get; set; } = "20:55";
    public int SlotMinutes { get; set; } = 5;
    public int Capacity { get; set; } = 10;
    public bool Pix { get; set; } = true;
    public bool Cash { get; set; } = true;
    public bool Card { get; set; } = true;
}
public record SettingsInput(bool Open, string? Days, string? OpensAt, string? ClosesAt, int SlotMinutes, int Capacity, bool Pix, bool Cash, bool Card);
public record PaymentInput(string? Status);
